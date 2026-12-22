from .poisson import DixonColesModel, PoissonModel

MODELS: dict[str, PoissonModel] = {model.code: model for model in (PoissonModel(), DixonColesModel())}


def get_model(code: str) -> PoissonModel:
    model = MODELS.get(code)
    if model is None:
        raise ValueError(f"Неизвестная модель {code}. Доступны: {', '.join(MODELS)}")
    return model
