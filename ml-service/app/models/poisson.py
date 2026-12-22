"""Модель Пуассона для счёта матча.

Ожидаемые голы:
    λ_хозяев = c · γ · атака_хозяев · защита_гостей
    λ_гостей = c ·     атака_гостей · защита_хозяев

c — средний уровень голов в лиге, γ — преимущество своего поля,
атака > 1 — забивает больше среднего, защита > 1 — пропускает больше среднего.
Параметры подбираются методом максимального правдоподобия (итерации Махера).
Вариант Диксона — Коулза добавляет вес свежих матчей и поправку ρ для счетов 0:0, 1:0, 0:1, 1:1.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date

from app.core.schemas import HistoryMatch

TOTAL_LINES = (1.5, 2.5, 3.5, 4.5)
EPSILON = 1e-9


@dataclass
class Ratings:
    attack: dict[int, float]
    defence: dict[int, float]
    team_matches: dict[int, int]
    base: float
    home_advantage: float
    rho: float = 0.0
    matches: int = 0
    date_from: date | None = None
    date_to: date | None = None

    def expected_goals(self, home: int, away: int) -> tuple[float, float]:
        """Команда без истории считается средней командой лиги."""
        att, dfn = self.attack, self.defence
        home_xg = self.base * self.home_advantage * att.get(home, 1.0) * dfn.get(away, 1.0)
        away_xg = self.base * att.get(away, 1.0) * dfn.get(home, 1.0)
        return home_xg, away_xg


@dataclass
class PoissonModel:
    """Независимые голы, все матчи окна с одинаковым весом."""

    code: str = "poisson"
    name: str = "Пуассон"
    description: str = (
        "Голы каждой команды распределены по Пуассону. Сила атаки и защиты считается "
        "по матчам последних windowDays дней с одинаковым весом."
    )
    default_params: dict[str, float] = field(
        default_factory=lambda: {"windowDays": 730, "priorMatches": 4}
    )

    # ---------- параметры ----------

    def resolve_params(self, params: dict[str, float]) -> dict[str, float]:
        unknown = set(params) - set(self.default_params)
        if unknown:
            raise ValueError(f"Неизвестные параметры модели: {', '.join(sorted(unknown))}")
        merged = {**self.default_params, **params}
        limits = {
            "windowDays": (60, 3650),
            "priorMatches": (0, 20),
            "halfLifeDays": (14, 1460),
        }
        for key, value in merged.items():
            low, high = limits.get(key, (-math.inf, math.inf))
            if not low <= value <= high or not math.isfinite(value):
                raise ValueError(f"{key} должен быть от {low} до {high}")
        return merged

    def weight(self, age_days: int, params: dict[str, float]) -> float:
        return 1.0

    # ---------- подбор параметров ----------

    def fit(
        self,
        history: list[HistoryMatch],
        on_date: date,
        params: dict[str, float],
        start: Ratings | None = None,
    ) -> Ratings:
        """Использует только матчи, сыгранные строго раньше on_date."""
        window = params["windowDays"]
        rows: list[tuple[int, int, int, int, float]] = []
        used: list[HistoryMatch] = []
        for item in history:
            age = (on_date - item.date).days
            if age <= 0 or age > window:
                continue
            w = self.weight(age, params)
            if w < 1e-3:
                continue
            rows.append((item.home_team_id, item.away_team_id, item.home_goals, item.away_goals, w))
            used.append(item)

        team_matches: dict[int, int] = {}
        for home, away, *_ in rows:
            team_matches[home] = team_matches.get(home, 0) + 1
            team_matches[away] = team_matches.get(away, 0) + 1

        if not rows:
            return Ratings({}, {}, {}, base=1.35, home_advantage=1.2)

        attack = {t: (start.attack.get(t, 1.0) if start else 1.0) for t in team_matches}
        defence = {t: (start.defence.get(t, 1.0) if start else 1.0) for t in team_matches}
        total_w = sum(r[4] for r in rows)
        base = sum(w * (hg + ag) for _, _, hg, ag, w in rows) / (2 * total_w) or 0.1
        gamma = start.home_advantage if start else 1.2
        prior = params["priorMatches"]

        for _ in range(200):
            # Атака: забитые / ожидаемые при атаке 1. prior добавляет «средние» матчи и тянет к 1.
            num = {t: prior * base for t in attack}
            den = {t: prior * base for t in attack}
            for home, away, hg, ag, w in rows:
                num[home] += w * hg
                den[home] += w * base * gamma * defence[away]
                num[away] += w * ag
                den[away] += w * base * defence[home]
            new_attack = {t: num[t] / den[t] for t in attack}

            num = {t: prior * base for t in defence}
            den = {t: prior * base for t in defence}
            for home, away, hg, ag, w in rows:
                num[away] += w * hg
                den[away] += w * base * gamma * new_attack[home]
                num[home] += w * ag
                den[home] += w * base * new_attack[away]
            new_defence = {t: num[t] / den[t] for t in defence}

            # Нормировка: средняя атака и защита равны 1, общий уровень несёт base.
            mean_attack = sum(new_attack.values()) / len(new_attack)
            mean_defence = sum(new_defence.values()) / len(new_defence)
            new_attack = {t: v / mean_attack for t, v in new_attack.items()}
            new_defence = {t: v / mean_defence for t, v in new_defence.items()}

            home_goals = sum(w * hg for _, _, hg, _, w in rows)
            away_goals = sum(w * ag for _, _, _, ag, w in rows)
            home_exp = sum(w * new_attack[h] * new_defence[a] for h, a, _, _, w in rows)
            away_exp = sum(w * new_attack[a] * new_defence[h] for h, a, _, _, w in rows)
            base_new = away_goals / away_exp if away_exp else base
            gamma_new = (home_goals / home_exp) / base_new if home_exp and base_new else gamma

            change = max(
                max(abs(new_attack[t] - attack[t]) for t in attack),
                max(abs(new_defence[t] - defence[t]) for t in defence),
                abs(gamma_new - gamma),
            )
            attack, defence, base, gamma = new_attack, new_defence, base_new, gamma_new
            if change < 1e-6:
                break

        dates = [m.date for m in used]
        ratings = Ratings(
            attack, defence, team_matches, base=base, home_advantage=gamma,
            matches=len(rows), date_from=min(dates), date_to=max(dates),
        )
        ratings.rho = self.fit_rho(rows, ratings)
        return ratings

    def fit_rho(self, rows: list[tuple[int, int, int, int, float]], ratings: Ratings) -> float:
        return 0.0

    # ---------- прогноз ----------

    def score_matrix(self, home_xg: float, away_xg: float, rho: float, max_goals: int) -> list[list[float]]:
        home_p = poisson_row(home_xg, max_goals)
        away_p = poisson_row(away_xg, max_goals)
        matrix = [[home_p[i] * away_p[j] for j in range(max_goals + 1)] for i in range(max_goals + 1)]
        if rho:
            for (i, j) in ((0, 0), (0, 1), (1, 0), (1, 1)):
                matrix[i][j] *= tau(i, j, home_xg, away_xg, rho)
        total = sum(map(sum, matrix))
        # Голы сверх max_goals почти невероятны: их доля распределяется пропорционально.
        return [[value / total for value in row] for row in matrix]


@dataclass
class DixonColesModel(PoissonModel):
    """Свежие матчи важнее старых, плюс поправка ρ на низкие счета."""

    code: str = "dixon_coles"
    name: str = "Диксон — Коулз"
    description: str = (
        "Пуассон с весом матчей, который убывает вдвое каждые halfLifeDays дней, "
        "и поправкой ρ для счетов 0:0, 1:0, 0:1 и 1:1."
    )
    default_params: dict[str, float] = field(
        default_factory=lambda: {"windowDays": 730, "priorMatches": 4, "halfLifeDays": 180}
    )

    def weight(self, age_days: int, params: dict[str, float]) -> float:
        return 0.5 ** (age_days / params["halfLifeDays"])

    def fit_rho(self, rows: list[tuple[int, int, int, int, float]], ratings: Ratings) -> float:
        low_scores = [
            (w, hg, ag, *ratings.expected_goals(h, a))
            for h, a, hg, ag, w in rows
            if hg <= 1 and ag <= 1
        ]
        if not low_scores:
            return 0.0

        def likelihood(rho: float) -> float:
            total = 0.0
            for w, hg, ag, lam, mu in low_scores:
                value = tau(hg, ag, lam, mu, rho)
                if value <= 0:
                    return -math.inf
                total += w * math.log(value)
            return total

        # Поиск золотым сечением на допустимом отрезке.
        low, high = -0.2, 0.2
        ratio = (math.sqrt(5) - 1) / 2
        a, b = high - ratio * (high - low), low + ratio * (high - low)
        fa, fb = likelihood(a), likelihood(b)
        for _ in range(30):
            if fa < fb:
                low, a, fa = a, b, fb
                b = low + ratio * (high - low)
                fb = likelihood(b)
            else:
                high, b, fb = b, a, fa
                a = high - ratio * (high - low)
                fa = likelihood(a)
        return round((low + high) / 2, 4)


def tau(home: int, away: int, lam: float, mu: float, rho: float) -> float:
    if home == 0 and away == 0:
        return 1 - lam * mu * rho
    if home == 0 and away == 1:
        return 1 + lam * rho
    if home == 1 and away == 0:
        return 1 + mu * rho
    if home == 1 and away == 1:
        return 1 - rho
    return 1.0


def poisson_row(rate: float, max_goals: int) -> list[float]:
    values = [math.exp(-rate)]
    for k in range(1, max_goals + 1):
        values.append(values[-1] * rate / k)
    return values


def summarize(matrix: list[list[float]]) -> dict:
    """Все вероятности считаются из одной матрицы, поэтому они согласованы между собой."""
    size = len(matrix)
    cells = [(i, j, matrix[i][j]) for i in range(size) for j in range(size)]
    home = sum(p for i, j, p in cells if i > j)
    draw = sum(p for i, j, p in cells if i == j)
    away = sum(p for i, j, p in cells if i < j)
    totals = []
    for line in TOTAL_LINES:
        over = sum(p for i, j, p in cells if i + j > line)
        totals.append({"line": line, "over": over, "under": 1 - over})
    both = sum(p for i, j, p in cells if i > 0 and j > 0)
    top = sorted(cells, key=lambda c: c[2], reverse=True)[:3]
    result = {
        "outcome": {"home": home, "draw": draw, "away": away},
        "totals": totals,
        "both_teams_score": both,
        "top_scores": [{"home": i, "away": j, "probability": p} for i, j, p in top],
        "home_scores": sum(p for i, j, p in cells if i > 0),
        "away_scores": sum(p for i, j, p in cells if j > 0),
    }
    check_consistency(result)
    return result


class InconsistentPrediction(ValueError):
    pass


def check_consistency(result: dict) -> None:
    """Проверка согласованности вероятностей между собой."""
    outcome = result["outcome"]
    if abs(outcome["home"] + outcome["draw"] + outcome["away"] - 1) > 1e-6:
        raise InconsistentPrediction("Сумма вероятностей исходов не равна 1")
    previous = 1.0
    for total in result["totals"]:
        if not -EPSILON <= total["over"] <= 1 + EPSILON or abs(total["over"] + total["under"] - 1) > 1e-6:
            raise InconsistentPrediction(f"Неверные вероятности тотала {total['line']}")
        if total["over"] > previous + EPSILON:
            raise InconsistentPrediction("Вероятность ТБ должна убывать с ростом линии")
        previous = total["over"]
    if result["both_teams_score"] > min(result["home_scores"], result["away_scores"]) + EPSILON:
        raise InconsistentPrediction("«Обе забьют» не может быть вероятнее гола одной из команд")
    # Если обе забили, голов минимум два: P(ТБ 1,5) ≥ P(обе забьют).
    if result["both_teams_score"] > result["totals"][0]["over"] + EPSILON:
        raise InconsistentPrediction("«Обе забьют» не может быть вероятнее ТБ 1,5")
