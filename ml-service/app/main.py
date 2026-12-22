"""Сервис прогнозов. Запуск: python -m app.main"""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app import __version__
from app.api.routes import router
from app.core.config import Settings, load_settings


def create_app(settings: Settings | None = None) -> FastAPI:
    app = FastAPI(title="Football Stats ML", version=__version__, description="Прогнозы матчей по модели Пуассона")
    app.state.settings = settings or load_settings()
    app.include_router(router)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, error: RequestValidationError) -> JSONResponse:
        # Без входных данных в ответе: в них может быть вся история матчей.
        fields = [{"field": ".".join(str(p) for p in item["loc"][1:]), "message": item["msg"]} for item in error.errors()[:20]]
        return JSONResponse(status_code=422, content={"detail": "Неверный формат запроса", "fields": fields})

    @app.exception_handler(Exception)
    async def unexpected_error(_: Request, error: Exception) -> JSONResponse:
        logging.getLogger("ml").exception("Ошибка расчёта")
        return JSONResponse(status_code=500, content={"detail": "Внутренняя ошибка сервиса прогнозов"})

    return app


def run() -> None:
    import uvicorn

    try:
        settings = load_settings()
    except RuntimeError as error:
        raise SystemExit(str(error)) from None
    uvicorn.run(create_app(settings), host=settings.host, port=settings.port, log_level=settings.log_level)


if __name__ == "__main__":
    run()
