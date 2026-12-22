import math
import random
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

TOKEN = "t" * 40


def sample_poisson(rng: random.Random, rate: float) -> int:
    limit, k, p = math.exp(-rate), 0, 1.0
    while True:
        p *= rng.random()
        if p <= limit:
            return k
        k += 1


@pytest.fixture
def league():
    """Синтетическая лига с известной силой команд: 10 команд, два круга."""
    rng = random.Random(7)
    attack = {1: 1.8, 2: 1.4, 3: 1.2, 4: 1.0, 5: 1.0, 6: 0.9, 7: 0.9, 8: 0.8, 9: 0.7, 10: 0.6}
    defence = {t: 1 / attack[t] ** 0.5 for t in attack}
    matches, day, next_id = [], date(2024, 8, 1), 1
    for _ in range(4):
        for home in attack:
            for away in attack:
                if home == away:
                    continue
                matches.append({
                    "id": next_id, "competitionId": 1, "date": day.isoformat(), "homeTeamId": home, "awayTeamId": away,
                    "homeGoals": sample_poisson(rng, 1.3 * 1.25 * attack[home] * defence[away]),
                    "awayGoals": sample_poisson(rng, 1.3 * attack[away] * defence[home]),
                })
                next_id += 1
                if next_id % 5 == 0:
                    day += timedelta(days=3)
    return matches


@pytest.fixture
def client():
    settings = Settings(host="127.0.0.1", port=8001, token=TOKEN, max_goals=10, log_level="warning")
    return TestClient(create_app(settings), headers={"X-Service-Token": TOKEN})
