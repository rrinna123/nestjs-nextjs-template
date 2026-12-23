import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StatisticsDto, StatisticsQueryDto } from './statistics.dto.js';
import { StatisticsService } from './statistics.service.js';

@ApiTags('Статистика (для вошедших пользователей)')
@ApiBearerAuth()
@Controller('statistics')
export class StatisticsController {
  constructor(private readonly statistics: StatisticsService) {}

  @Get()
  @ApiOperation({
    summary: 'Статистика лиги или всей базы',
    description: 'Считается по сыгранным матчам без технических результатов. Без фильтров — по всей базе.',
  })
  @ApiOkResponse({ type: StatisticsDto })
  get(@Query() query: StatisticsQueryDto) {
    return this.statistics.get(query);
  }
}
