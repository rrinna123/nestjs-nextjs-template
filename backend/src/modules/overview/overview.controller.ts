import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export class OverviewDto {
  @ApiProperty() competitions: number;
  @ApiProperty() teams: number;
  @ApiProperty() matches: number;
  @ApiProperty() finishedMatches: number;
  @ApiProperty() goals: number;
}

@ApiTags('Обзор (для вошедших пользователей)')
@ApiBearerAuth()
@Controller('overview')
export class OverviewController {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  @Get()
  @ApiOperation({ summary: 'Сводные числа по всей базе' })
  @ApiOkResponse({ type: OverviewDto })
  async get(): Promise<OverviewDto> {
    const [row] = await this.dataSource.query<OverviewDto[]>(`
      SELECT (SELECT count(*)::int FROM competitions) AS competitions,
             (SELECT count(*)::int FROM teams) AS teams,
             count(*)::int AS matches,
             count(*) FILTER (WHERE status = 'finished')::int AS "finishedMatches",
             coalesce(sum(home_score + away_score) FILTER (WHERE status = 'finished'), 0)::int AS goals
        FROM matches
    `);
    return row;
  }
}
