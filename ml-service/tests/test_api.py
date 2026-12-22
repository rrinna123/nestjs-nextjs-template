from app.evaluation.backtest import evaluate
from app.core.schemas import HistoryMatch


def test_health_is_public(client):
    client.headers.pop("X-Service-Token")
    assert client.get("/health").json()["status"] == "ok"
    assert client.get("/v1/models").status_code == 401


def test_predict(client, league):
    body = {"model": {"code": "dixon_coles"}, "history": league,
            "matches": [{"id": 1, "date": "2026-01-01", "homeTeamId": 1, "awayTeamId": 10}]}
    response = client.post("/v1/predict", json=body)
    assert response.status_code == 200
    item = response.json()["items"][0]
    assert item["outcome"]["home"] > 0.5
    assert {"expectedGoals", "topScores", "totals", "bothTeamsScore", "features", "trainingData"} <= item.keys()


def test_validation_errors(client):
    bad = {"model": {"code": "dixon_coles"}, "history": [], "matches": [{"id": 1, "date": "2026-02-30", "homeTeamId": 1, "awayTeamId": 1}]}
    assert client.post("/v1/predict", json=bad).status_code == 422
    unknown = {"model": {"code": "magic"}, "history": [], "matches": [{"id": 1, "date": "2026-01-01", "homeTeamId": 1, "awayTeamId": 2}]}
    assert "Неизвестная модель" in client.post("/v1/predict", json=unknown).json()["detail"]


def test_backtest_beats_baseline(league):
    params, report = evaluate("dixon_coles", {"windowDays": 3650}, [HistoryMatch.model_validate(m) for m in league], 5)
    metrics = report["metrics"]
    assert metrics["matches"] > 200
    assert metrics["brier"] < report["baseline"]["brier"]
    assert metrics["logLoss"] < report["baseline"]["logLoss"]
    assert set(report["calibration"]) == {"home", "draw", "away"}
    assert 0 <= report["calibrationError"] < 0.2
