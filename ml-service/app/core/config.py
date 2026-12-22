"""Настройки сервиса. Значения берутся из переменных окружения или файла .env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

SERVICE_ROOT = Path(__file__).resolve().parents[2]


def _load_env_file(path: Path) -> None:
    """Простой разбор .env без сторонних библиотек. Уже заданные переменные не перезаписываются."""
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


@dataclass(frozen=True)
class Settings:
    host: str
    port: int
    token: str
    max_goals: int
    log_level: str


def load_settings() -> Settings:
    _load_env_file(SERVICE_ROOT / ".env")
    token = os.environ.get("ML_SERVICE_TOKEN", "").strip()
    if len(token) < 32 or token.startswith("change-me"):
        raise RuntimeError(
            "ML_SERVICE_TOKEN должен быть случайной строкой не короче 32 символов "
            "и совпадать с ML_SERVICE_TOKEN в backend/.env. npm start в корне проекта задаёт его сам."
        )
    max_goals = int(os.environ.get("ML_MAX_GOALS", "10"))
    if not 6 <= max_goals <= 15:
        raise RuntimeError("ML_MAX_GOALS должен быть от 6 до 15")
    return Settings(
        host=os.environ.get("ML_HOST", "127.0.0.1"),
        port=int(os.environ.get("ML_PORT", "8001")),
        token=token,
        max_goals=max_goals,
        log_level=os.environ.get("ML_LOG_LEVEL", "info"),
    )
