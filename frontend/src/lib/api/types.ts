import type { MatchStatus, TeamShort } from "@/types/football";

export interface Page<T> {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface NamedRef {
  id: number;
  name: string;
}

export interface Overview {
  competitions: number;
  teams: number;
  matches: number;
  finishedMatches: number;
  goals: number;
}

export interface Competition extends NamedRef {
  code: string;
  type: string;
  country: string | null;
}

export interface SeasonInfo extends NamedRef {
  startDate: string | null;
  endDate: string | null;
}

export interface MatchInfo {
  id: number;
  competition: NamedRef;
  season: NamedRef;
  matchday: number | null;
  matchDate: string;
  kickoffAt: string | null;
  status: MatchStatus;
  awaitingResult: boolean;
  isAwarded: boolean;
  venue: string | null;
  homeTeam: TeamShort;
  awayTeam: TeamShort;
  homeScore: number | null;
  awayScore: number | null;
  homeScoreHt: number | null;
  awayScoreHt: number | null;
}

export interface MatchDetails extends MatchInfo {
  source: string;
  sourceMatchId: string;
  updatedAt: string;
}

export type Outcome = "win" | "draw" | "loss";

export interface FormMatch {
  matchId: number;
  matchDate: string;
  competition: string;
  opponent: TeamShort;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  outcome: Outcome;
  isAwarded: boolean;
}

export interface MatchForm {
  limit: number;
  home: FormMatch[];
  away: FormMatch[];
}

export interface Metric {
  key: string;
  home: number | null;
  away: number | null;
}

export interface Sample {
  matches: number;
  dateFrom: string | null;
  dateTo: string | null;
  matchesWithHalfTime: number;
}

export interface MatchStats {
  period: { limit: number; homeSample: Sample; awaySample: Sample; metrics: Metric[] };
  match: Metric[];
}

export interface HeadToHead {
  total: number;
  homeTeamWins: number;
  draws: number;
  awayTeamWins: number;
  items: MatchInfo[];
}

export type ImportStatus = "pending" | "running" | "completed" | "completed_with_errors" | "failed";

export interface ImportJob {
  id: number;
  origin: "snapshot" | "github";
  datasets: string[];
  status: ImportStatus;
  totalCount: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  createdAt: string;
  finishedAt: string | null;
}

export interface ImportErrorItem {
  id: string;
  sourceFile: string | null;
  lineNumber: number | null;
  rawRecord: string | null;
  message: string;
}

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  startedAt: string;
  lastUsedAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface PredictionTotal {
  line: number;
  over: number;
  under: number;
}

export interface Prediction {
  id: string;
  matchId: number;
  isCurrent: boolean;
  madeBeforeKickoff: boolean;
  outcome: { home: number; draw: number; away: number };
  expectedGoals: { home: number; away: number };
  totals: PredictionTotal[];
  bothTeamsScore: number;
  topScores: { home: number; away: number; probability: number }[];
  features: Record<string, Record<string, number | null>>;
  warnings: string[];
  model: { id: number; code: string; name: string; version: number };
  trainingData: { matches: number; dateFrom: string | null; dateTo: string | null };
  createdAt: string;
}

export interface PredictionHistoryItem extends Prediction {
  match: MatchInfo;
}

export interface Metrics {
  matches: number;
  brier: number | null;
  logLoss: number | null;
  accuracy: number | null;
  over25Brier?: number;
  bttsBrier?: number;
}

export interface CalibrationBin {
  from: number;
  to: number;
  count: number;
  predicted: number;
  observed: number;
}

export interface ModelReport {
  metrics: Metrics;
  baseline: Metrics;
  calibrationError: number | null;
  calibration: Record<"home" | "draw" | "away", CalibrationBin[]>;
  byCompetition: { competitionId: number; model: Metrics; baseline: Metrics }[];
  evaluatedFrom: string | null;
  evaluatedTo: string | null;
  minTeamMatches: number;
}

export interface ModelVersion {
  id: number;
  modelCode: string;
  modelName: string;
  version: number;
  params: Record<string, number>;
  status: "training" | "ready" | "failed";
  isActive: boolean;
  trainedAt: string | null;
  dataFrom: string | null;
  dataTo: string | null;
  trainingMatches: number | null;
  report: ModelReport | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface ModelCatalog {
  available: boolean;
  version: string | null;
  error: string | null;
  models: { code: string; name: string; description: string; defaultParams: Record<string, number> }[];
}

export interface PredictionRun {
  id: number;
  modelVersionId: number;
  modelName: string;
  competitionId: number | null;
  status: ImportStatus;
  totalCount: number;
  createdCount: number;
  skippedCount: number;
  errorCount: number;
  errors: { matchId: number | null; message: string }[];
  createdAt: string;
  finishedAt: string | null;
}

export interface DatasetSummary {
  totalMatches: number;
  finished: number;
  usable: number;
  excludedAwarded: number;
  withHalfTime: number;
  withShots: number;
  withCorners: number;
  dateFrom: string | null;
  dateTo: string | null;
  byCompetition: { competitionId: number; name: string; usable: number; dateFrom: string | null; dateTo: string | null }[];
}

export interface TeamListItem extends TeamShort {
  country: string;
  competitions: NamedRef[];
  played: number;
}

export interface TeamSummary {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  pointsPerGame: number | null;
  goalsForAvg: number | null;
  goalsAgainstAvg: number | null;
  cleanSheets: number;
  bothTeamsScoredShare: number | null;
  over25Share: number | null;
}

export interface TeamSeason {
  competition: NamedRef;
  season: NamedRef;
  position: number | null;
  teamsCount: number;
  played: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
}

export interface TeamDetails extends TeamShort {
  country: string;
  overall: TeamSummary;
  home: TeamSummary;
  away: TeamSummary;
  seasons: TeamSeason[];
  recent: FormMatch[];
  upcoming: MatchInfo[];
}

export interface TeamRate {
  team: TeamShort;
  played: number;
  goals: number;
  perMatch: number;
}

export interface Statistics {
  totals: {
    matches: number;
    goals: number;
    goalsPerMatch: number | null;
    homeWinShare: number | null;
    drawShare: number | null;
    awayWinShare: number | null;
    over25Share: number | null;
    bothTeamsScoredShare: number | null;
    cleanSheetShare: number | null;
    firstHalfGoalsShare: number | null;
    dateFrom: string | null;
    dateTo: string | null;
  };
  scores: { home: number; away: number; count: number }[];
  byMonth: { month: string; matches: number; goals: number; goalsPerMatch: number }[];
  bestAttack: TeamRate[];
  bestDefence: TeamRate[];
  highestScoring: MatchInfo[];
  biggestWins: MatchInfo[];
}
