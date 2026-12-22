import { HttpStatus, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { type PaginationQueryDto, toPage } from '@common/http/pagination.js';
import type { CreateModelVersionDto, ModelCatalogDto } from './dto/predictions.dto.js';
import { HistoryService } from './history.service.js';
import { toModelVersionDto } from './mappers.js';
import { MlClientService } from './ml-client.service.js';
import { ModelVersion } from './prediction.entities.js';

const MIN_TRAINING_MATCHES = 50;

/** Версии модели: подбор и проверка точности на прошлых матчах, выбор активной. */
@Injectable()
export class ModelVersionsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(ModelVersionsService.name);
  private current: Promise<void> | null = null;

  constructor(
    @InjectRepository(ModelVersion) private readonly versions: Repository<ModelVersion>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly ml: MlClientService,
    private readonly history: HistoryService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.versions.update(
      { status: 'training' },
      { status: 'failed', errorMessage: 'Обучение прервано перезапуском сервера' },
    );
  }

  async onApplicationShutdown(): Promise<void> {
    await this.current;
  }

  async waitForCurrent(): Promise<void> {
    await this.current;
  }

  async catalog(): Promise<ModelCatalogDto> {
    try {
      const [health, models] = await Promise.all([this.ml.health(), this.ml.models()]);
      return { available: true, version: health.version, error: null, models };
    } catch (error) {
      return { available: false, version: null, error: (error as Error).message, models: [] };
    }
  }

  async findAll(query: PaginationQueryDto) {
    const [items, total] = await this.versions.findAndCount({
      order: { id: query.order ?? 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return toPage(items.map(toModelVersionDto), total, query);
  }

  async findOne(id: number): Promise<ModelVersion> {
    const version = await this.versions.findOneBy({ id });
    if (!version) throw new ApiError(HttpStatus.NOT_FOUND, 'MODEL_NOT_FOUND', 'Версия модели не найдена');
    return version;
  }

  findActive(): Promise<ModelVersion | null> {
    return this.versions.findOneBy({ isActive: true });
  }

  /** Создаёт версию и запускает проверку в фоне. Ответ приходит сразу со статусом training. */
  async create(dto: CreateModelVersionDto, userId: string | null): Promise<ModelVersion> {
    const models = await this.ml.models();
    if (!models.some((item) => item.code === dto.modelCode)) {
      throw new ApiError(HttpStatus.BAD_REQUEST, 'UNKNOWN_MODEL', `Модели ${dto.modelCode} нет. Доступны: ${models.map((m) => m.code).join(', ')}`);
    }
    let version: ModelVersion;
    try {
      version = await this.dataSource.transaction(async (manager) => {
        const [{ next }] = await manager.query(
          'SELECT coalesce(max(version), 0) + 1 AS next FROM model_versions WHERE model_code = $1',
          [dto.modelCode],
        );
        return manager.save(manager.create(ModelVersion, {
          modelCode: dto.modelCode, version: Number(next), params: dto.params, createdBy: userId,
        }));
      });
    } catch (error) {
      if (error instanceof QueryFailedError && ['uq_model_versions_training', 'model_versions_model_code_version_key'].includes(error.driverError.constraint)) {
        throw new ApiError(HttpStatus.CONFLICT, 'MODEL_TRAINING_IN_PROGRESS', 'Другая версия модели ещё обучается');
      }
      throw error;
    }
    this.current = this.train(version, dto.activate).finally(() => (this.current = null));
    return version;
  }

  async activate(id: number): Promise<ModelVersion> {
    await this.dataSource.transaction(async (manager) => {
      const version = await manager.findOne(ModelVersion, { where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!version) throw new ApiError(HttpStatus.NOT_FOUND, 'MODEL_NOT_FOUND', 'Версия модели не найдена');
      if (version.status !== 'ready') {
        throw new ApiError(HttpStatus.CONFLICT, 'MODEL_NOT_READY', 'Активной можно сделать только готовую версию');
      }
      await manager.update(ModelVersion, { isActive: true }, { isActive: false });
      await manager.update(ModelVersion, id, { isActive: true });
    });
    return this.findOne(id);
  }

  private async train(version: ModelVersion, activate: boolean): Promise<void> {
    try {
      const history = await this.history.load();
      if (history.length < MIN_TRAINING_MATCHES) {
        throw new Error(`Недостаточно сыгранных матчей: ${history.length}, нужно хотя бы ${MIN_TRAINING_MATCHES}`);
      }
      const result = await this.ml.evaluate({ code: version.modelCode, params: version.params }, history);
      await this.versions.update(version.id, {
        status: 'ready',
        params: result.params,
        report: result.report as never,
        trainedAt: new Date(),
        dataFrom: history[0].date,
        dataTo: history.at(-1)!.date,
        trainingMatches: history.length,
      });
      const hasActive = await this.versions.existsBy({ isActive: true });
      if (activate || !hasActive) await this.activate(version.id);
      this.logger.log(`Модель ${version.modelCode} v${version.version} готова`);
    } catch (error) {
      const message = error instanceof QueryFailedError ? 'Ошибка базы данных' : (error as Error).message;
      if (error instanceof QueryFailedError) this.logger.error(error.message, error.stack);
      await this.versions.update(version.id, { status: 'failed', errorMessage: message }).catch(() => undefined);
    }
  }
}
