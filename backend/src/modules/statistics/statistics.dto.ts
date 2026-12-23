import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { MatchDto, TeamDto } from '@modules/matches/dto/match.dto.js';

export class StatisticsQueryDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'competitionId должен быть целым числом' })
  @Min(1)
  @Max(2_147_483_647)
  competitionId?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'seasonId должен быть целым числом' })
  @Min(1)
  @Max(2_147_483_647)
  seasonId?: number;
}

export class LeagueTotalsDto {
  @ApiProperty() matches: number;
  @ApiProperty() goals: number;
  @ApiProperty({ type: Number, nullable: true }) goalsPerMatch: number | null;
  @ApiProperty({ type: Number, nullable: true }) homeWinShare: number | null;
  @ApiProperty({ type: Number, nullable: true }) drawShare: number | null;
  @ApiProperty({ type: Number, nullable: true }) awayWinShare: number | null;
  @ApiProperty({ type: Number, nullable: true }) over25Share: number | null;
  @ApiProperty({ type: Number, nullable: true }) bothTeamsScoredShare: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Матчи без голов одной из команд' }) cleanSheetShare: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Доля голов первого тайма (где известен счёт тайма)' }) firstHalfGoalsShare: number | null;
  @ApiProperty({ type: String, nullable: true }) dateFrom: string | null;
  @ApiProperty({ type: String, nullable: true }) dateTo: string | null;
}

export class ScoreCountDto {
  @ApiProperty() home: number;
  @ApiProperty() away: number;
  @ApiProperty() count: number;
}

export class MonthGoalsDto {
  @ApiProperty({ example: '2025-08' }) month: string;
  @ApiProperty() matches: number;
  @ApiProperty() goals: number;
  @ApiProperty() goalsPerMatch: number;
}

export class TeamRateDto {
  @ApiProperty({ type: TeamDto }) team: TeamDto;
  @ApiProperty() played: number;
  @ApiProperty() goals: number;
  @ApiProperty() perMatch: number;
}

export class StatisticsDto {
  @ApiProperty({ type: LeagueTotalsDto }) totals: LeagueTotalsDto;
  @ApiProperty({ type: [ScoreCountDto], description: 'Самые частые счета' }) scores: ScoreCountDto[];
  @ApiProperty({ type: [MonthGoalsDto] }) byMonth: MonthGoalsDto[];
  @ApiProperty({ type: [TeamRateDto], description: 'Больше всех забивают за матч' }) bestAttack: TeamRateDto[];
  @ApiProperty({ type: [TeamRateDto], description: 'Меньше всех пропускают за матч' }) bestDefence: TeamRateDto[];
  @ApiProperty({ type: [MatchDto] }) highestScoring: MatchDto[];
  @ApiProperty({ type: [MatchDto] }) biggestWins: MatchDto[];
}
