import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiPage } from '@common/http/api-page.decorator.js';
import { TeamDetailsDto, TeamListItemDto, TeamsQueryDto } from './teams.dto.js';
import { TeamsService } from './teams.service.js';

@ApiTags('Команды (для вошедших пользователей)')
@ApiBearerAuth()
@Controller('teams')
export class TeamsController {
  constructor(private readonly teams: TeamsService) {}

  @Get()
  @ApiOperation({ summary: 'Список команд с поиском и фильтром по соревнованию' })
  @ApiPage(TeamListItemDto)
  findAll(@Query() query: TeamsQueryDto) {
    return this.teams.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Команда: показатели, сезоны, последние и ближайшие матчи' })
  @ApiOkResponse({ type: TeamDetailsDto })
  @ApiNotFoundResponse({ description: 'TEAM_NOT_FOUND' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.teams.findOne(id);
  }
}
