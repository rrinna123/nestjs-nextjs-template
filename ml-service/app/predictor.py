"""Прогноз на набор матчей. Матчи одной даты используют общую подгонку модели."""

from __future__ import annotations

from collections import defaultdict
from datetime import date

from app.core.schemas import HistoryMatch, PredictRequest, TargetMatch
from app.features.team_features import team_features
from app.models import get_model
from app.models.poisson import PoissonModel, Ratings, summarize

MIN_TEAM_MATCHES = 5


def clean_history(history: list[HistoryMatch]) -> list[HistoryMatch]:
    """Убирает дубли: один и тот же матч мог прийти дважды."""
    seen: set[tuple] = set()
    result = []
    for m in sorted(history, key=lambda item: (item.date, item.id)):
        key = (m.date, m.home_team_id, m.away_team_id)
        if key in seen:
            continue
        seen.add(key)
        result.append(m)
    return result


def predict_one(
    model: PoissonModel,
    ratings: Ratings,
    target: TargetMatch,
    history: list[HistoryMatch],
    max_goals: int,
) -> dict:
    home_xg, away_xg = ratings.expected_goals(target.home_team_id, target.away_team_id)
    summary = summarize(model.score_matrix(home_xg, away_xg, ratings.rho, max_goals))
    warnings = []
    for team_id, label in ((target.home_team_id, "хозяев"), (target.away_team_id, "гостей")):
        count = ratings.team_matches.get(team_id, 0)
        if count < MIN_TEAM_MATCHES:
            warnings.append(f"Мало данных о команде {label}: {count} матчей. Прогноз ближе к среднему по лиге")
    features = {
        side: team_features(
            team_id, history, target.date,
            round(ratings.attack[team_id], 4) if team_id in ratings.attack else None,
            round(ratings.defence[team_id], 4) if team_id in ratings.defence else None,
        )
        for side, team_id in (("home", target.home_team_id), ("away", target.away_team_id))
    }
    features["model"] = {
        "base_goals": round(ratings.base, 4),
        "home_advantage": round(ratings.home_advantage, 4),
        "rho": ratings.rho,
    }
    return {
        "match_id": target.id,
        "expected_goals": {"home": home_xg, "away": away_xg},
        **{key: summary[key] for key in ("outcome", "totals", "both_teams_score", "top_scores")},
        "features": features,
        "training_data": {"matches": ratings.matches, "date_from": ratings.date_from, "date_to": ratings.date_to},
        "warnings": warnings,
    }


def predict(request: PredictRequest, max_goals: int) -> tuple[dict[str, float], list[dict]]:
    model = get_model(request.model.code)
    params = model.resolve_params(request.model.params)
    history = clean_history(request.history)
    by_date: dict[date, list[TargetMatch]] = defaultdict(list)
    for target in request.matches:
        by_date[target.date].append(target)
    items = []
    for day in sorted(by_date):
        # Защита от утечки: модель видит только матчи, сыгранные до дня прогноза.
        ratings = model.fit(history, day, params)
        items.extend(predict_one(model, ratings, target, history, max_goals) for target in by_date[day])
    return params, items
