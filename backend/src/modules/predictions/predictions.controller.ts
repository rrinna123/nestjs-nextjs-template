import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiAcceptedResponse, ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ApiPage } from '@common/http/api-page.decorator.js';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { getRequestMeta } from '@common/http/request-meta.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { type AuthUser, CurrentUser, Roles } from '@modules/authorization/authorization.decorators.js';
import { UserRole } from '@modules/users/user.enums.js';
import {
  CreateModelVersionDto, DatasetSummaryDto, GeneratePredictionsDto, ModelCatalogDto, ModelVersionDto, PredictionDto,
  PredictionHistoryItemDto, PredictionRunDto, PredictionsQueryDto, RunsQueryDto,
} from './dto/predictions.dto.js';
import { toModelVersionDto, toRunDto } from './mappers.js';
import { ModelVersionsService } from './model-versions.service.js';
import { PredictionsService } from './predictions.service.js';

@ApiTags('Прогнозы')
@ApiBearerAuth()
@Controller()
export class PredictionsController {
  constructor(
    private readonly predictions: PredictionsService,
    private readonly audit: AuditService,
  ) {}

  @Get('matches/:id/prediction')
  @ApiOperation({ summary: 'Актуальный прогноз матча (для вошедших пользователей)' })
  @ApiOkResponse({ type: PredictionDto })
  @ApiNotFoundResponse({ description: 'MATCH_NOT_FOUND или PREDICTION_NOT_FOUND' })
  findForMatch(@Param('id', ParseIntPipe) id: number) {
    return this.predictions.findCurrent(id);
  }

  @Post('admin/predictions/generate')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Запустить расчёт прогнозов (admin)',
    description: 'Без параметров — все матчи, которые ещё не начались. Считается активной версией модели. Ход смотрите в GET /admin/predictions/runs/{id}.',
  })
  @ApiAcceptedResponse({ type: PredictionRunDto })
  async generate(@Body() dto: GeneratePredictionsDto, @CurrentUser() user: AuthUser, @Req() request: Request) {
    const run = await this.predictions.generate(dto, user.id);
    await this.audit.record(AuditAction.PredictionsStarted, user.id, getRequestMeta(request), { runId: run.id });
    return toRunDto(run);
  }

  @Get('admin/predictions')
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'История прогнозов (admin)', description: 'Включает прогнозы, заменённые повторным расчётом.' })
  @ApiPage(PredictionHistoryItemDto)
  findHistory(@Query() query: PredictionsQueryDto) {
    return this.predictions.findHistory(query);
  }

  @Get('admin/predictions/runs')
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'История запусков расчёта (admin)' })
  @ApiPage(PredictionRunDto)
  findRuns(@Query() query: RunsQueryDto) {
    return this.predictions.findRuns(query);
  }

  @Get('admin/predictions/runs/:id')
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'Состояние запуска расчёта (admin)' })
  @ApiOkResponse({ type: PredictionRunDto })
  findRun(@Param('id', ParseIntPipe) id: number) {
    return this.predictions.findRun(id);
  }

  @Get('admin/predictions/dataset')
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'Какие данные доступны модели (admin)' })
  @ApiOkResponse({ type: DatasetSummaryDto })
  dataset() {
    return this.predictions.datasetSummary();
  }
}

@ApiTags('Модели прогнозов (только admin)')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('admin/models')
export class ModelsController {
  constructor(
    private readonly models: ModelVersionsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Версии модели с показателями качества' })
  @ApiPage(ModelVersionDto)
  findAll(@Query() query: PaginationQueryDto) {
    return this.models.findAll(query);
  }

  @Get('catalog')
  @ApiOperation({ summary: 'Доступные алгоритмы и состояние Python-сервиса' })
  @ApiOkResponse({ type: ModelCatalogDto })
  catalog() {
    return this.models.catalog();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Версия модели с полным отчётом о точности' })
  @ApiOkResponse({ type: ModelVersionDto })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    return toModelVersionDto(await this.models.findOne(id));
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Обучить новую версию', description: 'Проверка точности идёт в фоне. Статус: training → ready или failed.' })
  @ApiAcceptedResponse({ type: ModelVersionDto })
  async create(@Body() dto: CreateModelVersionDto, @CurrentUser() user: AuthUser, @Req() request: Request) {
    const version = await this.models.create(dto, user.id);
    await this.audit.record(AuditAction.ModelTrainingStarted, user.id, getRequestMeta(request), { modelVersionId: version.id });
    return toModelVersionDto(version);
  }

  @Patch(':id/activate')
  @ApiOperation({ summary: 'Сделать версию активной', description: 'Новые прогнозы будут считаться ею.' })
  @ApiOkResponse({ type: ModelVersionDto })
  async activate(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Req() request: Request) {
    const version = await this.models.activate(id);
    await this.audit.record(AuditAction.ModelActivated, user.id, getRequestMeta(request), { modelVersionId: id });
    return toModelVersionDto(version);
  }
}
