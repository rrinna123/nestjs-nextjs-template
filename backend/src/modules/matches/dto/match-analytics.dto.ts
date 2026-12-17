import { ApiProperty } from '@nestjs/swagger';
import { MatchDto, TeamDto } from './match.dto.js';

export type Outcome = 'win' | 'draw' | 'loss';

export class FormMatchDto {
  @ApiProperty() matchId: number;
  @ApiProperty() matchDate: string;
  @ApiProperty() competition: string;
  @ApiProperty({ type: TeamDto }) opponent: TeamDto;
  @ApiProperty({ description: 'Команда играла дома' }) isHome: boolean;
  @ApiProperty() goalsFor: number;
  @ApiProperty() goalsAgainst: number;
  @ApiProperty({ type: Number, nullable: true }) goalsForHt: number | null;
  @ApiProperty({ type: Number, nullable: true }) goalsAgainstHt: number | null;
  @ApiProperty({ enum: ['win', 'draw', 'loss'] }) outcome: Outcome;
  @ApiProperty() isAwarded: boolean;
}

export class MatchFormDto {
  @ApiProperty() limit: number;
  @ApiProperty({ type: [FormMatchDto], description: 'Новые первыми' }) home: FormMatchDto[];
  @ApiProperty({ type: [FormMatchDto] }) away: FormMatchDto[];
}

export class MetricDto {
  @ApiProperty({ example: 'goalsForAvg' }) key: string;
  @ApiProperty({ type: Number, nullable: true, description: 'null — данных нет' }) home: number | null;
  @ApiProperty({ type: Number, nullable: true }) away: number | null;
}

export class SampleDto {
  @ApiProperty({ description: 'Сколько матчей вошло в расчёт' }) matches: number;
  @ApiProperty({ type: String, nullable: true }) dateFrom: string | null;
  @ApiProperty({ type: String, nullable: true }) dateTo: string | null;
  @ApiProperty({ description: 'У скольких из них известен счёт первого тайма' }) matchesWithHalfTime: number;
}

export class PeriodStatsDto {
  @ApiProperty() limit: number;
  @ApiProperty({ type: SampleDto }) homeSample: SampleDto;
  @ApiProperty({ type: SampleDto }) awaySample: SampleDto;
  @ApiProperty({ type: [MetricDto] }) metrics: MetricDto[];
}

export class MatchStatsDto {
  @ApiProperty({ type: PeriodStatsDto, description: 'По последним матчам команд до этого матча' }) period: PeriodStatsDto;
  @ApiProperty({ type: [MetricDto], description: 'Статистика самого матча' }) match: MetricDto[];
}

export class HeadToHeadDto {
  @ApiProperty({ description: 'Всего сыгранных очных встреч в базе до этого матча' }) total: number;
  @ApiProperty({ description: 'Победы команды, которая сейчас хозяин. Считаются по всем встречам' }) homeTeamWins: number;
  @ApiProperty() draws: number;
  @ApiProperty() awayTeamWins: number;
  @ApiProperty({ type: [MatchDto], description: 'Последние встречи, не больше limit' }) items: MatchDto[];
}
