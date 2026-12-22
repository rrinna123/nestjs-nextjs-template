from __future__ import annotations

import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from fastapi.concurrency import run_in_threadpool

from app import __version__
from app.core.schemas import (
    EvaluateRequest, EvaluateResponse, HealthResponse, ModelInfo, PredictRequest, PredictResponse,
)
from app.evaluation.backtest import evaluate
from app.models import MODELS
from app.models.poisson import InconsistentPrediction
from app.predictor import predict

router = APIRouter()


def require_token(request: Request, x_service_token: Annotated[str | None, Header()] = None) -> None:
    """Сервис принимает запросы только от NestJS, у которого есть общий секрет."""
    expected: str = request.app.state.settings.token
    if not x_service_token or not secrets.compare_digest(x_service_token, expected):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Неверный X-Service-Token")


@router.get("/health", response_model=HealthResponse, tags=["Состояние"])
def health() -> HealthResponse:
    return HealthResponse(status="ok", version=__version__, models=list(MODELS))


@router.get("/v1/models", response_model=list[ModelInfo], dependencies=[Depends(require_token)], tags=["Модели"])
def models() -> list[ModelInfo]:
    return [
        ModelInfo(code=m.code, name=m.name, description=m.description, default_params=m.default_params)
        for m in MODELS.values()
    ]


@router.post("/v1/predict", response_model=PredictResponse, dependencies=[Depends(require_token)], tags=["Прогноз"])
async def predict_route(body: PredictRequest, request: Request) -> PredictResponse:
    try:
        # Расчёт занимает процессор: выполняем его вне цикла событий.
        params, items = await run_in_threadpool(predict, body, request.app.state.settings.max_goals)
    except (ValueError, InconsistentPrediction) as error:
        raise HTTPException(422, str(error)) from error
    return PredictResponse(model_code=body.model.code, params=params, items=items)


@router.post("/v1/evaluate", response_model=EvaluateResponse, dependencies=[Depends(require_token)], tags=["Точность"])
async def evaluate_route(body: EvaluateRequest) -> EvaluateResponse:
    try:
        params, report = await run_in_threadpool(
            evaluate, body.model.code, body.model.params, body.history, body.min_team_matches
        )
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return EvaluateResponse(model_code=body.model.code, params=params, report=report)
