import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Query, Req } from '@nestjs/common';
import { ApiAcceptedResponse, ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ApiPage } from '@common/http/api-page.decorator.js';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { getRequestMeta } from '@common/http/request-meta.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { type AuthUser, CurrentUser, Roles } from '@modules/authorization/authorization.decorators.js';
import { UserRole } from '@modules/users/user.enums.js';
import { DatasetDto, ImportErrorDto, ImportJobDto, ImportsQueryDto, StartImportDto } from './dto/imports.dto.js';
import { ImportsService } from './imports.service.js';
import { DATASETS } from './openfootball/datasets.js';

@ApiTags('Импорт (только admin)')
@ApiBearerAuth()
@Roles(UserRole.Admin)
@Controller('imports')
export class ImportsController {
  constructor(
    private readonly imports: ImportsService,
    private readonly audit: AuditService,
  ) {}

  @Get('datasets')
  @ApiOperation({ summary: 'Наборы, доступные для импорта' })
  @ApiOkResponse({ type: [DatasetDto] })
  datasets(): DatasetDto[] {
    return DATASETS.map(({ key, title, file }) => ({ key, title, file }));
  }

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Запустить импорт', description: 'Возвращает запуск со статусом pending. Ход смотрите через GET /imports/{id}.' })
  @ApiAcceptedResponse({ type: ImportJobDto })
  async start(@Body() dto: StartImportDto, @CurrentUser() user: AuthUser, @Req() request: Request) {
    const job = await this.imports.start(dto, user.id);
    await this.audit.record(AuditAction.ImportStarted, user.id, getRequestMeta(request), { importId: job.id });
    return job;
  }

  @Get()
  @ApiOperation({ summary: 'История импортов' })
  @ApiPage(ImportJobDto)
  findAll(@Query() query: ImportsQueryDto) {
    return this.imports.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Состояние запуска' })
  @ApiOkResponse({ type: ImportJobDto })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.imports.findOne(id);
  }

  @Get(':id/errors')
  @ApiOperation({ summary: 'Ошибки запуска' })
  @ApiPage(ImportErrorDto)
  findErrors(@Param('id', ParseIntPipe) id: number, @Query() query: PaginationQueryDto) {
    return this.imports.findErrors(id, query);
  }
}
