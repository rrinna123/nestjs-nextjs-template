import { HttpStatus, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, QueryFailedError, Repository } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { type PaginationQueryDto, toPage } from '@common/http/pagination.js';
import { FootballDataSource, ImportError, ImportJob, type ImportStatus } from './import.entities.js';
import { MatchImporterService } from './match-importer.service.js';
import { DATASETS } from './openfootball/datasets.js';
import { parseFootballTxt, type ParseProblem } from './openfootball/football-txt.parser.js';
import { OpenfootballLoader } from './openfootball/openfootball.loader.js';
import type { ImportsQueryDto, StartImportDto } from './dto/imports.dto.js';

const SOURCE_CODE = 'openfootball-europe';

@Injectable()
export class ImportsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(ImportsService.name);
  private current: Promise<void> | null = null;

  constructor(
    @InjectRepository(ImportJob) private readonly jobs: Repository<ImportJob>,
    @InjectRepository(ImportError) private readonly errors: Repository<ImportError>,
    @InjectRepository(FootballDataSource) private readonly sources: Repository<FootballDataSource>,
    private readonly loader: OpenfootballLoader,
    private readonly importer: MatchImporterService,
  ) {}

  /** Импорт, прерванный перезапуском сервера, не должен вечно числиться активным. */
  async onApplicationBootstrap(): Promise<void> {
    const interrupted = await this.jobs.findBy({ status: In(['pending', 'running']) });
    for (const job of interrupted) {
      await this.errors.insert({ runId: job.id, message: 'Импорт прерван перезапуском сервера' });
      await this.jobs.update(job.id, { status: 'failed', errorCount: job.errorCount + 1, finishedAt: new Date() });
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.current;
  }

  /** Создаёт запуск и сразу возвращает его; обработка идёт в фоне. */
  async start(dto: StartImportDto, userId: string | null): Promise<ImportJob> {
    const source = await this.sources.findOneByOrFail({ code: SOURCE_CODE });
    let job: ImportJob;
    try {
      job = await this.jobs.save(
        this.jobs.create({
          sourceId: source.id,
          startedBy: userId,
          origin: dto.origin,
          datasets: dto.datasets ?? DATASETS.map((item) => item.key),
        }),
      );
    } catch (error) {
      if (error instanceof QueryFailedError && error.driverError.constraint === 'uq_import_runs_active') {
        throw new ApiError(HttpStatus.CONFLICT, 'IMPORT_ALREADY_RUNNING', 'Другой импорт ещё выполняется');
      }
      throw error;
    }
    this.current = this.run(job).finally(() => (this.current = null));
    return job;
  }

  /** Дождаться фоновой обработки: нужно CLI и тестам. */
  async waitForCurrent(): Promise<void> {
    await this.current;
  }

  async findAll(query: ImportsQueryDto) {
    const [items, total] = await this.jobs.findAndCount({
      where: query.status ? { status: query.status } : {},
      relations: { source: true },
      order: { id: query.order ?? 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return toPage(items, total, query);
  }

  async findOne(id: number): Promise<ImportJob> {
    const job = await this.jobs.findOne({ where: { id }, relations: { source: true } });
    if (!job) throw new ApiError(HttpStatus.NOT_FOUND, 'IMPORT_NOT_FOUND', 'Запуск импорта не найден');
    return job;
  }

  async findErrors(id: number, query: PaginationQueryDto) {
    await this.findOne(id);
    const [items, total] = await this.errors.findAndCount({
      where: { runId: id },
      order: { id: query.order ?? 'asc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return toPage(items, total, query);
  }

  private async run(job: ImportJob): Promise<void> {
    const totals = { totalCount: 0, createdCount: 0, updatedCount: 0, skippedCount: 0, errorCount: 0 };
    let failedDatasets = 0;
    try {
      await this.jobs.update(job.id, { status: 'running', startedAt: new Date() });
      for (const dataset of DATASETS.filter((item) => job.datasets.includes(item.key))) {
        try {
          const content = await this.loader.load(dataset, job.origin);
          const parsed = parseFootballTxt(content, dataset.season);
          if (!parsed.matches.length) throw new Error('В файле не найдено ни одного матча');
          const counters = await this.importer.import(dataset, job.sourceId, parsed.matches);
          const problems = [...parsed.problems, ...counters.problems];
          await this.saveProblems(job.id, dataset.file, problems);
          totals.totalCount += parsed.matches.length + parsed.problems.length;
          totals.createdCount += counters.created;
          totals.updatedCount += counters.updated;
          totals.skippedCount += counters.skipped;
          totals.errorCount += problems.length;
        } catch (error) {
          failedDatasets += 1;
          totals.errorCount += 1;
          const isDatabaseError = error instanceof QueryFailedError;
          if (isDatabaseError) this.logger.error(error.message, error.stack);
          await this.errors.insert({
            runId: job.id,
            sourceFile: dataset.file,
            message: isDatabaseError ? 'Ошибка базы данных при записи набора' : (error as Error).message,
          });
        }
        await this.jobs.update(job.id, totals);
      }
      const status: ImportStatus =
        failedDatasets === job.datasets.length ? 'failed' : totals.errorCount ? 'completed_with_errors' : 'completed';
      await this.jobs.update(job.id, { ...totals, status, finishedAt: new Date() });
      this.logger.log(`Импорт #${job.id}: ${status}, добавлено ${totals.createdCount}, обновлено ${totals.updatedCount}`);
    } catch (error) {
      this.logger.error(`Импорт #${job.id} прерван`, (error as Error).stack);
      await this.jobs
        .update(job.id, { ...totals, status: 'failed', finishedAt: new Date() })
        .catch(() => undefined);
    }
  }

  private async saveProblems(runId: number, sourceFile: string, problems: ParseProblem[]): Promise<void> {
    for (let start = 0; start < problems.length; start += 500) {
      await this.errors.insert(problems.slice(start, start + 500).map((item) => ({ ...item, runId, sourceFile })));
    }
  }
}
