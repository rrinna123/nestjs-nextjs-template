import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiPage } from '@common/http/api-page.decorator.js';
import { HeadToHeadDto, MatchFormDto, MatchStatsDto } from './dto/match-analytics.dto.js';
import { HistoryQueryDto, MatchesQueryDto } from './dto/match-query.dto.js';
import { MatchDetailsDto, MatchDto } from './dto/match.dto.js';
import { MatchAnalyticsService } from './match-analytics.service.js';
import { MatchesService } from './matches.service.js';

@ApiTags('Матчи (для вошедших пользователей)')
@ApiBearerAuth()
@Controller('matches')
export class MatchesController {
  constructor(
    private readonly matches: MatchesService,
    private readonly analytics: MatchAnalyticsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Список матчей с фильтрами', description: 'По умолчанию новые первыми (order=desc).' })
  @ApiPage(MatchDto)
  findAll(@Query() query: MatchesQueryDto) {
    return this.matches.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Основная информация о матче' })
  @ApiOkResponse({ type: MatchDetailsDto })
  @ApiNotFoundResponse({ description: 'MATCH_NOT_FOUND' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.matches.findOne(id);
  }

  @Get(':id/form')
  @ApiOperation({ summary: 'Последние матчи обеих команд до этого матча' })
  @ApiOkResponse({ type: MatchFormDto })
  getForm(@Param('id', ParseIntPipe) id: number, @Query() { limit }: HistoryQueryDto) {
    return this.analytics.getForm(id, limit);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Сравнительная статистика. null означает, что данных нет' })
  @ApiOkResponse({ type: MatchStatsDto })
  getStats(@Param('id', ParseIntPipe) id: number, @Query() { limit }: HistoryQueryDto) {
    return this.analytics.getStats(id, limit);
  }

  @Get(':id/head-to-head')
  @ApiOperation({ summary: 'Очные встречи до этого матча' })
  @ApiOkResponse({ type: HeadToHeadDto })
  getHeadToHead(@Param('id', ParseIntPipe) id: number, @Query() { limit }: HistoryQueryDto) {
    return this.analytics.getHeadToHead(id, limit);
  }
}
