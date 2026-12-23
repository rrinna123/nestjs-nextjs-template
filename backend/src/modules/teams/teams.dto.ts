import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { NamedRefDto, MatchDto, TeamDto } from '@modules/matches/dto/match.dto.js';
import { FormMatchDto } from '@modules/matches/dto/match-analytics.dto.js';

export class TeamsQueryDto extends PaginationQueryDto {
  @ApiProperty({ required: false, description: 'Поиск по названию' })
  @IsOptional()
  @IsString({ message: 'search должен быть строкой' })
  @MaxLength(100, { message: 'search слишком длинный' })
  search?: string;

  @ApiProperty({ required: false, description: 'Только команды, игравшие в этом соревновании' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'competitionId должен быть целым числом' })
  @Min(1)
  @Max(2_147_483_647)
  competitionId?: number;
}

export class TeamListItemDto extends TeamDto {
  @ApiProperty() country: string;
  @ApiProperty({ type: [NamedRefDto] }) competitions: NamedRefDto[];
  @ApiProperty({ description: 'Сыграно матчей в базе' }) played: number;
}

export class TeamSummaryDto {
  @ApiProperty() played: number;
  @ApiProperty() won: number;
  @ApiProperty() drawn: number;
  @ApiProperty() lost: number;
  @ApiProperty() goalsFor: number;
  @ApiProperty() goalsAgainst: number;
  @ApiProperty() points: number;
  @ApiProperty({ type: Number, nullable: true, description: 'null — матчей нет' }) pointsPerGame: number | null;
  @ApiProperty({ type: Number, nullable: true }) goalsForAvg: number | null;
  @ApiProperty({ type: Number, nullable: true }) goalsAgainstAvg: number | null;
  @ApiProperty() cleanSheets: number;
  @ApiProperty({ type: Number, nullable: true, description: 'Доля матчей, где забили обе команды' }) bothTeamsScoredShare: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Доля матчей с тоталом больше 2,5' }) over25Share: number | null;
}

export class TeamSeasonDto {
  @ApiProperty({ type: NamedRefDto }) competition: NamedRefDto;
  @ApiProperty({ type: NamedRefDto }) season: NamedRefDto;
  @ApiProperty({ type: Number, nullable: true, description: 'Место по сыгранным матчам' }) position: number | null;
  @ApiProperty() teamsCount: number;
  @ApiProperty() played: number;
  @ApiProperty() points: number;
  @ApiProperty() goalsFor: number;
  @ApiProperty() goalsAgainst: number;
}

export class TeamDetailsDto extends TeamDto {
  @ApiProperty() country: string;
  @ApiProperty({ type: TeamSummaryDto, description: 'Все сыгранные матчи в базе' }) overall: TeamSummaryDto;
  @ApiProperty({ type: TeamSummaryDto }) home: TeamSummaryDto;
  @ApiProperty({ type: TeamSummaryDto }) away: TeamSummaryDto;
  @ApiProperty({ type: [TeamSeasonDto], description: 'Новые сезоны первыми' }) seasons: TeamSeasonDto[];
  @ApiProperty({ type: [FormMatchDto], description: 'Последние 10 сыгранных матчей, новые первыми' }) recent: FormMatchDto[];
  @ApiProperty({ type: [MatchDto], description: 'Ближайшие 5 матчей' }) upcoming: MatchDto[];
}
