"""Проверка точности по времени: каждый матч прогнозируется только по более ранним матчам."""

from __future__ import annotations

import math
from collections import defaultdict
from datetime import date

from app.core.schemas import HistoryMatch
from app.models import get_model
from app.models.poisson import summarize
from app.predictor import clean_history

OUTCOMES = ("home", "draw", "away")
BINS = 10


def actual_outcome(m: HistoryMatch) -> str:
    return "home" if m.home_goals > m.away_goals else "away" if m.home_goals < m.away_goals else "draw"


class Scores:
    """Накопитель метрик для одного набора прогнозов."""

    def __init__(self) -> None:
        self.n = 0
        self.brier = 0.0
        self.log_loss = 0.0
        self.correct = 0
        self.over25_brier = 0.0
        self.btts_brier = 0.0
        self.has_totals = False

    def add(self, probs: dict[str, float], actual: str, over25: float | None = None,
            btts: float | None = None, match: HistoryMatch | None = None) -> None:
        self.n += 1
        self.brier += sum((probs[o] - (o == actual)) ** 2 for o in OUTCOMES)
        self.log_loss -= math.log(max(probs[actual], 1e-15))
        self.correct += max(OUTCOMES, key=lambda o: probs[o]) == actual
        if over25 is not None and btts is not None and match is not None:
            self.has_totals = True
            self.over25_brier += (over25 - (match.home_goals + match.away_goals > 2.5)) ** 2
            self.btts_brier += (btts - (match.home_goals > 0 and match.away_goals > 0)) ** 2

    def result(self) -> dict:
        if not self.n:
            return {"matches": 0, "brier": None, "logLoss": None, "accuracy": None}
        data = {
            "matches": self.n,
            "brier": round(self.brier / self.n, 4),
            "logLoss": round(self.log_loss / self.n, 4),
            "accuracy": round(self.correct / self.n, 4),
        }
        if self.has_totals:
            data["over25Brier"] = round(self.over25_brier / self.n, 4)
            data["bttsBrier"] = round(self.btts_brier / self.n, 4)
        return data


def evaluate(code: str, raw_params: dict[str, float], history: list[HistoryMatch], min_team_matches: int) -> tuple[dict, dict]:
    model = get_model(code)
    params = model.resolve_params(raw_params)
    by_competition: dict[int, list[HistoryMatch]] = defaultdict(list)
    for m in clean_history(history):
        by_competition[m.competition_id].append(m)

    overall, baseline = Scores(), Scores()
    calibration = {o: [[0.0, 0, 0] for _ in range(BINS)] for o in OUTCOMES}  # сумма прогнозов, число, попадания
    per_competition = []
    evaluated_dates: list[date] = []

    for competition_id, matches in sorted(by_competition.items()):
        comp_scores, comp_baseline = Scores(), Scores()
        by_date: dict[date, list[HistoryMatch]] = defaultdict(list)
        for m in matches:
            by_date[m.date].append(m)
        ratings = None
        for day in sorted(by_date):
            past = [m for m in matches if m.date < day]
            counts = defaultdict(int)
            for m in past:
                counts[m.home_team_id] += 1
                counts[m.away_team_id] += 1
            targets = [m for m in by_date[day]
                       if counts[m.home_team_id] >= min_team_matches and counts[m.away_team_id] >= min_team_matches]
            if not targets:
                continue
            # Прошлое решение — хорошая стартовая точка: подгонка сходится за несколько итераций.
            ratings = model.fit(past, day, params, start=ratings)
            # Базовая модель: частоты исходов в этой лиге до этого дня (со сглаживанием).
            freq = {o: 1.0 for o in OUTCOMES}
            for m in past:
                freq[actual_outcome(m)] += 1
            total = sum(freq.values())
            base_probs = {o: freq[o] / total for o in OUTCOMES}
            for m in targets:
                home_xg, away_xg = ratings.expected_goals(m.home_team_id, m.away_team_id)
                summary = summarize(model.score_matrix(home_xg, away_xg, ratings.rho, 10))
                probs = summary["outcome"]
                actual = actual_outcome(m)
                over25 = summary["totals"][1]["over"]
                for scores in (overall, comp_scores):
                    scores.add(probs, actual, over25, summary["both_teams_score"], m)
                for scores in (baseline, comp_baseline):
                    scores.add(base_probs, actual)
                for o in OUTCOMES:
                    cell = calibration[o][min(int(probs[o] * BINS), BINS - 1)]
                    cell[0] += probs[o]
                    cell[1] += 1
                    cell[2] += actual == o
                evaluated_dates.append(day)
        per_competition.append({
            "competitionId": competition_id,
            "model": comp_scores.result(),
            "baseline": comp_baseline.result(),
        })

    calibration_report = {}
    ece_total = 0.0
    for o in OUTCOMES:
        bins = []
        for index, (predicted, count, hits) in enumerate(calibration[o]):
            if count:
                ece_total += abs(predicted - hits)
                bins.append({
                    "from": index / BINS, "to": (index + 1) / BINS, "count": count,
                    "predicted": round(predicted / count, 4), "observed": round(hits / count, 4),
                })
        calibration_report[o] = bins
    result = overall.result()
    report = {
        "metrics": result,
        "baseline": baseline.result(),
        # Средний разрыв между прогнозом и фактической частотой (по всем исходам).
        "calibrationError": round(ece_total / (3 * result["matches"]), 4) if result["matches"] else None,
        "calibration": calibration_report,
        "byCompetition": per_competition,
        "evaluatedFrom": min(evaluated_dates).isoformat() if evaluated_dates else None,
        "evaluatedTo": max(evaluated_dates).isoformat() if evaluated_dates else None,
        "minTeamMatches": min_team_matches,
    }
    return params, report
