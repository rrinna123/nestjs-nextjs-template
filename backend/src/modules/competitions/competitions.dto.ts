import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { TeamDto } from '@modules/matches/dto/match.dto.js';

export class CompetitionsQueryDto extends PaginationQueryDto {
  @ApiProperty({ required: false, description: 'Поиск по названию' })
  @IsOptional()
  @IsString({ message: 'search должен быть строкой' })
  @MaxLength(100, { message: 'search слишком длинный' })
  search?: string;

  @ApiProperty({ required: false, enum: ['name', 'id'], default: 'name' })
  @IsOptional()
  @IsIn(['name', 'id'], { message: 'sort должен быть name или id' })
  sort: 'name' | 'id' = 'name';
}

export class CompetitionDto {
  @ApiProperty() id: number;
  @ApiProperty({ example: 'ua1' }) code: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ['league', 'cup', 'international'] }) type: string;
  @ApiProperty({ type: String, nullable: true }) country: string | null;
}

export class SeasonDto {
  @ApiProperty() id: number;
  @ApiProperty({ example: '2024/25' }) name: string;
  @ApiProperty({ type: String, nullable: true }) startDate: string | null;
  @ApiProperty({ type: String, nullable: true }) endDate: string | null;
}

export class StandingDto {
  @ApiProperty() position: number;
  @ApiProperty({ type: TeamDto }) team: TeamDto;
  @ApiProperty() played: number;
  @ApiProperty() won: number;
  @ApiProperty() drawn: number;
  @ApiProperty() lost: number;
  @ApiProperty() goalsFor: number;
  @ApiProperty() goalsAgainst: number;
  @ApiProperty() points: number;
}
