import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ApiError } from '@common/http/api-error.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';

export interface HistoryItem {
  id: number;
  competitionId: number;
  date: string;
  homeTeamId: number;
  awayTeamId: number;
  homeGoals: number;
  awayGoals: number;
}

export interface TargetItem {
  id: number;
  date: string;
  homeTeamId: number;
  awayTeamId: number;
}

export interface ModelSpec {
  code: string;
  params: Record<string, number>;
}

export interface MlPrediction {
  matchId: number;
  expectedGoals: { home: number; away: number };
  outcome: { home: number; draw: number; away: number };
  topScores: { home: number; away: number; probability: number }[];
  totals: { line: number; over: number; under: number }[];
  bothTeamsScore: number;
  features: Record<string, Record<string, number | null>>;
  trainingData: { matches: number; dateFrom: string | null; dateTo: string | null };
  warnings: string[];
}

export interface MlModelInfo {
  code: string;
  name: string;
  description: string;
  defaultParams: Record<string, number>;
}

/** Ошибка, которую стоит показать администратору как есть. */
export class MlServiceError extends ApiError {}

/** HTTP-клиент Python-сервиса. Все ошибки переводит в понятные ответы API. */
@Injectable()
export class MlClientService {
  private readonly logger = new Logger(MlClientService.name);

  constructor(@Inject(appConfig.KEY) private readonly config: AppConfigType) {}

  get isConfigured(): boolean {
    return this.config.ml.token !== null;
  }

  async health(): Promise<{ status: string; version: string; models: string[] }> {
    return this.request('GET', '/health');
  }

  models(): Promise<MlModelInfo[]> {
    return this.request('GET', '/v1/models');
  }

  predict(model: ModelSpec, history: HistoryItem[], matches: TargetItem[]) {
    return this.request<{ modelCode: string; params: Record<string, number>; items: MlPrediction[] }>(
      'POST', '/v1/predict', { model, history, matches },
    );
  }

  evaluate(model: ModelSpec, history: HistoryItem[]) {
    return this.request<{ modelCode: string; params: Record<string, number>; report: Record<string, unknown> }>(
      'POST', '/v1/evaluate', { model, history, minTeamMatches: 5 }, this.config.ml.evaluateTimeoutMs,
    );
  }

  private async request<T>(method: 'GET' | 'POST', path: string, body?: unknown, timeoutMs = this.config.ml.timeoutMs): Promise<T> {
    const { url, token } = this.config.ml;
    if (!token) {
      throw new MlServiceError(HttpStatus.SERVICE_UNAVAILABLE, 'ML_NOT_CONFIGURED', 'Сервис прогнозов не настроен: задайте ML_SERVICE_TOKEN');
    }
    let response: Response;
    try {
      const init: RequestInit = { method, headers: { 'X-Service-Token': token }, signal: AbortSignal.timeout(timeoutMs) };
      if (body !== undefined) {
        init.headers = { 'X-Service-Token': token, 'Content-Type': 'application/json' };
        init.body = JSON.stringify(body);
      }
      response = await fetch(`${url}${path}`, init);
    } catch (error) {
      const timedOut = (error as Error).name === 'TimeoutError';
      throw new MlServiceError(
        HttpStatus.SERVICE_UNAVAILABLE,
        timedOut ? 'ML_TIMEOUT' : 'ML_UNAVAILABLE',
        timedOut ? 'Сервис прогнозов не ответил вовремя' : 'Сервис прогнозов недоступен. Проверьте, что он запущен',
      );
    }
    const data = (await response.json().catch(() => null)) as { detail?: unknown } | null;
    if (!response.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail : `код ${response.status}`;
      this.logger.warn(`${method} ${path}: ${detail}`);
      if (response.status === 401) {
        throw new MlServiceError(HttpStatus.BAD_GATEWAY, 'ML_AUTH_FAILED', 'Сервис прогнозов не принял токен: ML_SERVICE_TOKEN различается');
      }
      throw new MlServiceError(HttpStatus.BAD_GATEWAY, 'ML_REJECTED', `Сервис прогнозов вернул ошибку: ${detail}`);
    }
    return data as T;
  }
}
