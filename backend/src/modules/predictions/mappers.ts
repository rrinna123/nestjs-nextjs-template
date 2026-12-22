import type { Match } from '@modules/matches/match.entities.js';
import type { ModelVersionDto, PredictionDto, PredictionRunDto } from './dto/predictions.dto.js';
import { modelName } from './model-names.js';
import type { ModelVersion, Prediction, PredictionRun } from './prediction.entities.js';

const round = (value: number, digits = 4) => Math.round(value * 10 ** digits) / 10 ** digits;

export function toModelVersionDto(version: ModelVersion): ModelVersionDto {
  const { id, modelCode, version: number, params, status, isActive, trainedAt, dataFrom, dataTo, trainingMatches, report, errorMessage, createdAt } = version;
  return {
    id, modelCode, modelName: modelName(modelCode), version: number, params, status, isActive,
    trainedAt, dataFrom, dataTo, trainingMatches, report, errorMessage, createdAt,
  };
}

export function toRunDto(run: PredictionRun): PredictionRunDto {
  return {
    id: run.id,
    modelVersionId: run.modelVersionId,
    modelName: run.modelVersion ? `${modelName(run.modelVersion.modelCode)} v${run.modelVersion.version}` : '',
    competitionId: run.competitionId,
    status: run.status,
    totalCount: run.totalCount,
    createdCount: run.createdCount,
    skippedCount: run.skippedCount,
    errorCount: run.errorCount,
    errors: run.errors,
    createdAt: run.createdAt,
    finishedAt: run.finishedAt,
  };
}

/** Начало матча, а если время неизвестно — начало дня по UTC. */
export function kickoffOf(match: Pick<Match, 'kickoffAt' | 'matchDate'>): Date {
  return match.kickoffAt ?? new Date(`${match.matchDate}T00:00:00Z`);
}

export function toPredictionDto(prediction: Prediction, match: Pick<Match, 'kickoffAt' | 'matchDate'>): PredictionDto {
  const { modelVersion: version } = prediction;
  const overs = [prediction.over15Prob, prediction.over25Prob, prediction.over35Prob, prediction.over45Prob];
  return {
    id: prediction.id,
    matchId: prediction.matchId,
    isCurrent: prediction.isCurrent,
    madeBeforeKickoff: prediction.createdAt < kickoffOf(match),
    outcome: { home: prediction.homeWinProb, draw: prediction.drawProb, away: prediction.awayWinProb },
    expectedGoals: { home: prediction.expectedHomeGoals, away: prediction.expectedAwayGoals },
    totals: [1.5, 2.5, 3.5, 4.5].map((line, index) => ({ line, over: overs[index], under: round(1 - overs[index], 5) })),
    bothTeamsScore: prediction.bothTeamsScoreProb,
    topScores: prediction.topScores,
    features: prediction.features,
    warnings: prediction.warnings,
    model: { id: version.id, code: version.modelCode, name: modelName(version.modelCode), version: version.version },
    trainingData: { matches: prediction.trainingMatches, dateFrom: prediction.dataFrom, dateTo: prediction.dataTo },
    createdAt: prediction.createdAt,
  };
}
