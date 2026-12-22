import { HttpStatus, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, QueryFailedError, Repository } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { toPage } from '@common/http/pagination.js';
import { Competition } from '@modules/competitions/competition.entities.js';
import { toMatchDto } from '@modules/matches/dto/match.dto.js';
import { Match } from '@modules/matches/match.entities.js';
import type { GeneratePredictionsDto, PredictionsQueryDto, RunsQueryDto } from './dto/predictions.dto.js';
import { HistoryService } from './history.service.js';
import { kickoffOf, toPredictionDto, toRunDto } from './mappers.js';
import { type MlPrediction, MlClientService } from './ml-client.service.js';
import { ModelVersionsService } from './model-versions.service.js';
import { type ModelVersion, Prediction, PredictionRun, type RunError, type RunStatus } from './prediction.entities.js';

const CHUNK = 500;
const MAX_STORED_ERRORS = 200;
const MIN_LEAGUE_HISTORY = 30;

@Injectable()
export class PredictionsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(PredictionsService.name);
  private current: Promise<void> | null = null;

  constructor(
    @InjectRepository(Prediction) private readonly predictions: Repository<Prediction>,
    @InjectRepository(PredictionRun) private readonly runs: Repository<PredictionRun>,
    @InjectRepository(Match) private readonly matches: Repository<Match>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly ml: MlClientService,
    private readonly history: HistoryService,
    private readonly models: ModelVersionsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.runs.update(
      { status: In(['pending', 'running']) },
      { status: 'failed', finishedAt: new Date(), errors: [{ matchId: null, message: 'Расчёт прерван перезапуском сервера' }] },
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.current;
  }

  async waitForCurrent(): Promise<void> {
    await this.current;
  }

  async generate(dto: GeneratePredictionsDto, userId: string | null): Promise<PredictionRun> {
    const model = await this.models.findActive();
    if (!model) {
      throw new ApiError(HttpStatus.CONFLICT, 'NO_ACTIVE_MODEL', 'Нет активной версии модели. Обучите и выберите её на странице моделей');
    }
    if (dto.competitionId && !(await this.dataSource.manager.existsBy(Competition, { id: dto.competitionId }))) {
      throw new ApiError(HttpStatus.NOT_FOUND, 'COMPETITION_NOT_FOUND', 'Соревнование не найдено');
    }
    let run: PredictionRun;
    try {
      run = await this.runs.save(this.runs.create({
        modelVersionId: model.id, startedBy: userId, competitionId: dto.competitionId ?? null, matchIds: dto.matchIds ?? null,
      }));
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.constraint === 'uq_prediction_runs_active') {
        throw new ApiError(HttpStatus.CONFLICT, 'PREDICTIONS_RUNNING', 'Другой расчёт прогнозов ещё выполняется');
      }
      throw error;
    }
    run.modelVersion = model;
    this.current = this.process(run, model).finally(() => (this.current = null));
    return run;
  }

  /** Прогноз строится только для матчей, которые ещё не начались. */
  private async findTargets(run: PredictionRun): Promise<{ targets: Match[]; skipped: RunError[] }> {
    const builder = this.matches
      .createQueryBuilder('m')
      .innerJoinAndSelect('m.competitionSeason', 'cs')
      .orderBy('m.matchDate')
      .addOrderBy('m.id');
    if (run.competitionId) builder.andWhere('cs.competitionId = :competitionId', { competitionId: run.competitionId });
    if (run.matchIds) builder.andWhere('m.id IN (:...ids)', { ids: run.matchIds });
    else builder.andWhere("m.status = 'scheduled' AND coalesce(m.kickoffAt, CAST(m.matchDate AS timestamptz)) > now()");
    const found = await builder.getMany();

    const now = Date.now();
    const skipped: RunError[] = [];
    const targets = found.filter((match) => {
      const upcoming = match.status === 'scheduled' && kickoffOf(match).getTime() > now;
      if (!upcoming) skipped.push({ matchId: match.id, message: 'Матч уже начался или завершён: прогноз строится только заранее' });
      return upcoming;
    });
    for (const id of run.matchIds ?? []) {
      if (!found.some((match) => match.id === id)) skipped.push({ matchId: id, message: 'Матч не найден' });
    }
    return { targets, skipped };
  }

  private async process(run: PredictionRun, model: ModelVersion): Promise<void> {
    const errors: RunError[] = [];
    const counters = { totalCount: 0, createdCount: 0, skippedCount: 0, errorCount: 0 };
    const fail = (matchIds: (number | null)[], message: string) => {
      counters.errorCount += matchIds.length;
      for (const matchId of matchIds) if (errors.length < MAX_STORED_ERRORS) errors.push({ matchId, message });
    };
    try {
      await this.runs.update(run.id, { status: 'running', startedAt: new Date() });
      const { targets, skipped } = await this.findTargets(run);
      counters.totalCount = targets.length + skipped.length;
      counters.skippedCount = skipped.length;
      errors.push(...skipped.slice(0, MAX_STORED_ERRORS));

      const byCompetition = new Map<number, Match[]>();
      for (const match of targets) {
        const list = byCompetition.get(match.competitionSeason.competitionId) ?? [];
        list.push(match);
        byCompetition.set(match.competitionSeason.competitionId, list);
      }
      for (const [competitionId, matches] of byCompetition) {
        const lastDate = matches.at(-1)!.matchDate;
        const history = await this.history.load({ competitionId, before: lastDate });
        if (history.length < MIN_LEAGUE_HISTORY) {
          fail(matches.map((m) => m.id), `В лиге только ${history.length} сыгранных матчей, нужно хотя бы ${MIN_LEAGUE_HISTORY}`);
          continue;
        }
        for (let start = 0; start < matches.length; start += CHUNK) {
          const chunk = matches.slice(start, start + CHUNK);
          try {
            const response = await this.ml.predict(
              { code: model.modelCode, params: model.params },
              history,
              chunk.map((m) => ({ id: m.id, date: m.matchDate, homeTeamId: m.homeTeamId, awayTeamId: m.awayTeamId })),
            );
            counters.createdCount += await this.save(run, model, response.items);
          } catch (error) {
            const message = error instanceof ApiError ? error.message : 'Ошибка сохранения прогнозов';
            if (!(error instanceof ApiError)) this.logger.error((error as Error).message, (error as Error).stack);
            fail(chunk.map((m) => m.id), message);
          }
          await this.runs.update(run.id, { ...counters, errors });
        }
      }
      const status: RunStatus =
        counters.errorCount && !counters.createdCount ? 'failed' : counters.errorCount || counters.skippedCount ? 'completed_with_errors' : 'completed';
      await this.runs.update(run.id, { ...counters, errors, status, finishedAt: new Date() });
      this.logger.log(`Прогнозы #${run.id}: ${status}, создано ${counters.createdCount}`);
    } catch (error) {
      this.logger.error(`Расчёт прогнозов #${run.id} прерван`, (error as Error).stack);
      fail([null], 'Расчёт прерван из-за внутренней ошибки');
      await this.runs.update(run.id, { ...counters, errors, status: 'failed', finishedAt: new Date() }).catch(() => undefined);
    }
  }

  /** Старые прогнозы не удаляются: они остаются в истории с is_current = false. */
  private save(run: PredictionRun, model: ModelVersion, items: MlPrediction[]): Promise<number> {
    return this.dataSource.transaction(async (manager) => {
      const ids = items.map((item) => item.matchId);
      if (!ids.length) return 0;
      await manager.update(Prediction, { matchId: In(ids), isCurrent: true }, { isCurrent: false });
      const over = (item: MlPrediction, line: number) => item.totals.find((t) => t.line === line)!.over;
      await manager.insert(Prediction, items.map((item) => ({
        matchId: item.matchId,
        modelVersionId: model.id,
        runId: run.id,
        isCurrent: true,
        homeWinProb: item.outcome.home,
        drawProb: item.outcome.draw,
        awayWinProb: item.outcome.away,
        expectedHomeGoals: item.expectedGoals.home,
        expectedAwayGoals: item.expectedGoals.away,
        over15Prob: over(item, 1.5),
        over25Prob: over(item, 2.5),
        over35Prob: over(item, 3.5),
        over45Prob: over(item, 4.5),
        bothTeamsScoreProb: item.bothTeamsScore,
        topScores: item.topScores,
        features: item.features,
        warnings: item.warnings,
        trainingMatches: item.trainingData.matches,
        dataFrom: item.trainingData.dateFrom,
        dataTo: item.trainingData.dateTo,
      })));
      return items.length;
    });
  }

  async findCurrent(matchId: number) {
    const match = await this.matches.findOneBy({ id: matchId });
    if (!match) throw new ApiError(HttpStatus.NOT_FOUND, 'MATCH_NOT_FOUND', 'Матч не найден');
    const prediction = await this.predictions.findOne({
      where: { matchId, isCurrent: true },
      relations: { modelVersion: true },
    });
    if (!prediction) throw new ApiError(HttpStatus.NOT_FOUND, 'PREDICTION_NOT_FOUND', 'Прогноз для этого матча ещё не рассчитан');
    return toPredictionDto(prediction, match);
  }

  async findHistory(query: PredictionsQueryDto) {
    const builder = this.predictions
      .createQueryBuilder('p')
      .innerJoinAndSelect('p.modelVersion', 'model')
      .innerJoinAndSelect('p.match', 'm')
      .innerJoinAndSelect('m.competitionSeason', 'cs')
      .innerJoinAndSelect('cs.competition', 'competition')
      .innerJoinAndSelect('cs.season', 'season')
      .innerJoinAndSelect('m.homeTeam', 'homeTeam')
      .innerJoinAndSelect('m.awayTeam', 'awayTeam');
    if (query.matchId) builder.andWhere('p.matchId = :matchId', query);
    if (query.modelVersionId) builder.andWhere('p.modelVersionId = :modelVersionId', query);
    if (query.current) builder.andWhere('p.isCurrent = :current', { current: query.current === 'true' });
    const [items, total] = await builder
      .orderBy('p.createdAt', query.order === 'asc' ? 'ASC' : 'DESC')
      .addOrderBy('p.id', query.order === 'asc' ? 'ASC' : 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return toPage(items.map((item) => ({ ...toPredictionDto(item, item.match), match: toMatchDto(item.match) })), total, query);
  }

  async findRuns(query: RunsQueryDto) {
    const [items, total] = await this.runs.findAndCount({
      where: query.status ? { status: query.status } : {},
      relations: { modelVersion: true },
      order: { id: query.order ?? 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return toPage(items.map(toRunDto), total, query);
  }

  async findRun(id: number) {
    const run = await this.runs.findOne({ where: { id }, relations: { modelVersion: true } });
    if (!run) throw new ApiError(HttpStatus.NOT_FOUND, 'RUN_NOT_FOUND', 'Расчёт не найден');
    return toRunDto(run);
  }

  datasetSummary() {
    return this.history.summary();
  }
}
