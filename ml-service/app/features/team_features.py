"""Показатели команды до даты матча — единый набор признаков для модели и для отчёта."""

from __future__ import annotations

from datetime import date

from app.core.schemas import HistoryMatch

FORM_WINDOWS = (5, 10, 20)
VENUE_WINDOW = 10


def _outcomes(team_id: int, matches: list[HistoryMatch]) -> list[tuple[int, int, int]]:
    """(забито, пропущено, соперник) с точки зрения команды."""
    result = []
    for m in matches:
        if m.home_team_id == team_id:
            result.append((m.home_goals, m.away_goals, m.away_team_id))
        else:
            result.append((m.away_goals, m.home_goals, m.home_team_id))
    return result


def _summary(prefix: str, rows: list[tuple[int, int, int]]) -> dict[str, float | None]:
    keys = ("matches", "ppg", "win_pct", "draw_pct", "loss_pct", "goals_for_avg", "goals_against_avg")
    if not rows:
        return {f"{prefix}_{key}": (0 if key == "matches" else None) for key in keys}
    n = len(rows)
    wins = sum(gf > ga for gf, ga, _ in rows)
    draws = sum(gf == ga for gf, ga, _ in rows)
    return {
        f"{prefix}_matches": n,
        f"{prefix}_ppg": round((3 * wins + draws) / n, 3),
        f"{prefix}_win_pct": round(wins / n, 4),
        f"{prefix}_draw_pct": round(draws / n, 4),
        f"{prefix}_loss_pct": round((n - wins - draws) / n, 4),
        f"{prefix}_goals_for_avg": round(sum(gf for gf, _, _ in rows) / n, 3),
        f"{prefix}_goals_against_avg": round(sum(ga for _, ga, _ in rows) / n, 3),
    }


def team_features(
    team_id: int,
    history: list[HistoryMatch],
    on_date: date,
    attack: float | None,
    defence: float | None,
) -> dict[str, float | None]:
    """history должна содержать только матчи той же лиги. Учитывается всё, что было строго раньше on_date."""
    before = sorted((m for m in history if m.date < on_date), key=lambda m: (m.date, m.id), reverse=True)
    own = [m for m in before if team_id in (m.home_team_id, m.away_team_id)]

    # Сила соперника — его очки за игру по всей истории до матча.
    points: dict[int, list[int]] = {}
    for m in before:
        home_points = 3 if m.home_goals > m.away_goals else 1 if m.home_goals == m.away_goals else 0
        away_points = 3 if m.away_goals > m.home_goals else 1 if m.home_goals == m.away_goals else 0
        points.setdefault(m.home_team_id, []).append(home_points)
        points.setdefault(m.away_team_id, []).append(away_points)
    ppg = {team: sum(values) / len(values) for team, values in points.items()}

    features: dict[str, float | None] = {"attack": attack, "defence": defence}
    for window in FORM_WINDOWS:
        rows = _outcomes(team_id, own[:window])
        features.update(_summary(f"form{window}", rows))
        opponents = [ppg[opp] for _, _, opp in rows if opp in ppg]
        features[f"form{window}_opponent_ppg"] = round(sum(opponents) / len(opponents), 3) if opponents else None
    home = [m for m in own if m.home_team_id == team_id][:VENUE_WINDOW]
    away = [m for m in own if m.away_team_id == team_id][:VENUE_WINDOW]
    features.update(_summary("home", _outcomes(team_id, home)))
    features.update(_summary("away", _outcomes(team_id, away)))
    return features
