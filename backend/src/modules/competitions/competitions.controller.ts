import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiPage } from '@common/http/api-page.decorator.js';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { CompetitionDto, CompetitionsQueryDto, SeasonDto, StandingDto } from './competitions.dto.js';
import { CompetitionsService } from './competitions.service.js';

@ApiTags('Соревнования (для вошедших пользователей)')
@ApiBearerAuth()
@Controller('competitions')
export class CompetitionsController {
  constructor(private readonly competitions: CompetitionsService) {}

  @Get()
  @ApiOperation({ summary: 'Список соревнований' })
  @ApiPage(CompetitionDto)
  findAll(@Query() query: CompetitionsQueryDto) {
    return this.competitions.findAll(query);
  }

  @Get(':id/seasons')
  @ApiOperation({ summary: 'Сезоны соревнования, по умолчанию новые первыми' })
  @ApiPage(SeasonDto)
  findSeasons(@Param('id', ParseIntPipe) id: number, @Query() query: PaginationQueryDto) {
    return this.competitions.findSeasons(id, query);
  }

  @Get(':id/seasons/:seasonId/standings')
  @ApiOperation({ summary: 'Турнирная таблица по сыгранным матчам', description: 'При равенстве очков: разница мячей, затем забитые.' })
  @ApiOkResponse({ type: [StandingDto] })
  findStandings(@Param('id', ParseIntPipe) id: number, @Param('seasonId', ParseIntPipe) seasonId: number) {
    return this.competitions.findStandings(id, seasonId);
  }
}
