"""Оценка модели без NestJS по выгруженному CSV.

    python -m app.cli data/matches.csv --model dixon_coles

CSV выгружает команда npm run ml:export в папке backend.
"""

from __future__ import annotations

import argparse
import csv
import json

from app.core.schemas import HistoryMatch
from app.evaluation.backtest import evaluate
from app.models import MODELS


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("csv_path")
    parser.add_argument("--model", default="dixon_coles", choices=list(MODELS))
    parser.add_argument("--min-team-matches", type=int, default=5)
    args = parser.parse_args()
    with open(args.csv_path, encoding="utf-8") as file:
        history = [HistoryMatch.model_validate(row) for row in csv.DictReader(file)]
    params, report = evaluate(args.model, {}, history, args.min_team_matches)
    print(json.dumps({"model": args.model, "params": params, **report}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
