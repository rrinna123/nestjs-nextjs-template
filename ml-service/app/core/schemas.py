"""Формат обмена с NestJS. Поля в JSON — в camelCase, как во всём API проекта."""

from __future__ import annotations

from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, model_validator
from pydantic.alias_generators import to_camel


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class ModelSpec(Schema):
    code: str = Field(pattern=r"^[a-z_]{2,30}$")
    params: dict[str, float] = Field(default_factory=dict)


class HistoryMatch(Schema):
    """Сыгранный матч с известным счётом."""

    id: int
    competition_id: int = 0
    date: date
    home_team_id: int
    away_team_id: int
    home_goals: int = Field(ge=0, le=30)
    away_goals: int = Field(ge=0, le=30)

    @model_validator(mode="after")
    def different_teams(self) -> "HistoryMatch":
        if self.home_team_id == self.away_team_id:
            raise ValueError("Команда не может играть сама с собой")
        return self


class TargetMatch(Schema):
    """Матч, для которого нужен прогноз."""

    id: int
    date: date
    home_team_id: int
    away_team_id: int


class PredictRequest(Schema):
    model: ModelSpec
    history: list[HistoryMatch] = Field(max_length=50_000)
    matches: list[TargetMatch] = Field(min_length=1, max_length=2_000)


class EvaluateRequest(Schema):
    model: ModelSpec
    history: list[HistoryMatch] = Field(min_length=1, max_length=50_000)
    min_team_matches: int = Field(default=5, ge=1, le=50)


class Probability3(Schema):
    home: float
    draw: float
    away: float


class GoalsPair(Schema):
    home: float
    away: float


class ScoreProbability(Schema):
    home: int
    away: int
    probability: float


class TotalLine(Schema):
    line: float
    over: float
    under: float


class TrainingData(Schema):
    matches: int
    date_from: date | None
    date_to: date | None


class Prediction(Schema):
    match_id: int
    expected_goals: GoalsPair
    outcome: Probability3
    top_scores: list[ScoreProbability]
    totals: list[TotalLine]
    both_teams_score: float
    features: dict[str, dict[str, float | None]]
    training_data: TrainingData
    warnings: list[str]


class PredictResponse(Schema):
    model_code: str
    params: dict[str, float]
    items: list[Prediction]


class ModelInfo(Schema):
    code: str
    name: str
    description: str
    default_params: dict[str, float]


class HealthResponse(Schema):
    status: str
    version: str
    models: list[str]


class EvaluateResponse(Schema):
    model_code: str
    params: dict[str, float]
    report: dict[str, Any]
