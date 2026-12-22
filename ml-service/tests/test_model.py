from datetime import date

import pytest

from app.core.schemas import HistoryMatch, PredictRequest
from app.features.team_features import team_features
from app.models import get_model
from app.models.poisson import InconsistentPrediction, check_consistency, summarize
from app.predictor import predict


def history(league):
    return [HistoryMatch.model_validate(m) for m in league]


@pytest.mark.parametrize("code", ["poisson", "dixon_coles"])
def test_recovers_team_strength(league, code):
    model = get_model(code)
    ratings = model.fit(history(league), date(2025, 3, 10), model.resolve_params({"windowDays": 3650}))
    assert ratings.attack[1] > ratings.attack[5] > ratings.attack[10]
    assert ratings.defence[1] < ratings.defence[10]
    assert 1.05 < ratings.home_advantage < 1.5
    assert -0.2 <= ratings.rho <= 0.2


def test_probabilities_are_consistent():
    model = get_model("dixon_coles")
    summary = summarize(model.score_matrix(1.6, 0.9, -0.08, 10))
    outcome = summary["outcome"]
    assert outcome["home"] > outcome["away"]
    assert sum(outcome.values()) == pytest.approx(1)
    overs = [t["over"] for t in summary["totals"]]
    assert overs == sorted(overs, reverse=True)
    assert [t["line"] for t in summary["totals"]] == [1.5, 2.5, 3.5, 4.5]
    assert len(summary["top_scores"]) == 3
    assert summary["top_scores"][0]["probability"] >= summary["top_scores"][2]["probability"]


def test_consistency_check_catches_errors():
    broken = {
        "outcome": {"home": 0.5, "draw": 0.3, "away": 0.3},
        "totals": [], "both_teams_score": 0.1, "home_scores": 0.5, "away_scores": 0.5,
    }
    with pytest.raises(InconsistentPrediction):
        check_consistency(broken)


def test_ignores_matches_after_kickoff(league):
    """Результаты, ставшие известны после матча, не должны менять прогноз."""
    target = {"id": 999, "date": "2025-01-10", "homeTeamId": 1, "awayTeamId": 2}
    past = [m for m in league if m["date"] < "2025-01-10"]
    request = lambda items: PredictRequest.model_validate({"model": {"code": "dixon_coles"}, "history": items, "matches": [target]})
    _, with_future = predict(request(league), 10)
    _, without_future = predict(request(past), 10)
    assert with_future[0]["outcome"] == without_future[0]["outcome"]
    assert with_future[0]["training_data"]["date_to"] < date(2025, 1, 10)


def test_duplicates_do_not_change_prediction(league):
    target = {"id": 999, "date": "2026-01-10", "homeTeamId": 3, "awayTeamId": 4}
    request = lambda items: PredictRequest.model_validate({"model": {"code": "poisson"}, "history": items, "matches": [target]})
    assert predict(request(league + league[:50]), 10)[1] == predict(request(league), 10)[1]


def test_unknown_team_gets_league_average_and_warning(league):
    target = {"id": 1, "date": "2026-01-10", "homeTeamId": 1, "awayTeamId": 77}
    request = PredictRequest.model_validate({"model": {"code": "dixon_coles"}, "history": league, "matches": [target]})
    item = predict(request, 10)[1][0]
    assert any("гостей: 0" in w for w in item["warnings"])
    assert item["features"]["away"]["attack"] is None


def test_team_features(league):
    feats = team_features(1, history(league), date(2030, 1, 1), 1.5, 0.8)
    assert feats["form5_matches"] == 5 and feats["form20_matches"] == 20
    assert feats["form10_win_pct"] + feats["form10_draw_pct"] + feats["form10_loss_pct"] == pytest.approx(1)
    assert feats["home_matches"] == 10 and feats["away_matches"] == 10
    assert feats["form10_opponent_ppg"] is not None
    empty = team_features(1, history(league), date(2000, 1, 1), None, None)
    assert empty["form5_matches"] == 0 and empty["form5_ppg"] is None


def test_rejects_bad_params():
    with pytest.raises(ValueError):
        get_model("poisson").resolve_params({"halfLifeDays": 100})
    with pytest.raises(ValueError):
        get_model("dixon_coles").resolve_params({"windowDays": 5})
