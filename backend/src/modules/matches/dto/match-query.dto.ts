import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, Matches, Max, Min } from 'class-validator';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { MATCH_STATUSES, type MatchStatus } from '../match.entities.js';

const MAX_INTEGER = 2_147_483_647;

function IdFilter(name: string): PropertyDecorator {
  return (target, key) => {
    ApiProperty({ required: false, type: Number })(target, key);
    IsOptional()(target, key);
    Type(() => Number)(target, key);
    IsInt({ message: `${name} должен быть целым числом` })(target, key);
    Min(1, { message: `${name} должен быть положительным` })(target, key);
    Max(MAX_INTEGER, { message: `${name} слишком большой` })(target, key);
  };
}

function DateFilter(name: string): PropertyDecorator {
  return (target, key) => {
    ApiProperty({ required: false, example: '2026-12-31' })(target, key);
    IsOptional()(target, key);
    IsISO8601({ strict: true }, { message: `${name}: такой даты не существует` })(target, key);
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: `${name} нужен в формате ГГГГ-ММ-ДД` })(target, key);
  };
}

export class MatchesQueryDto extends PaginationQueryDto {
  @IdFilter('competitionId') competitionId?: number;
  @IdFilter('seasonId') seasonId?: number;
  @IdFilter('teamId') teamId?: number;
  @DateFilter('dateFrom') dateFrom?: string;
  @DateFilter('dateTo') dateTo?: string;

  @ApiProperty({ enum: MATCH_STATUSES, required: false })
  @IsOptional()
  @IsIn(MATCH_STATUSES, { message: 'Неизвестный статус матча' })
  status?: MatchStatus;

  @ApiProperty({ enum: ['date', 'matchday'], required: false, default: 'date' })
  @IsOptional()
  @IsIn(['date', 'matchday'], { message: 'sort должен быть date или matchday' })
  sort: 'date' | 'matchday' = 'date';
}

export class HistoryQueryDto {
  @ApiProperty({ required: false, default: 5, minimum: 1, maximum: 20, description: 'Сколько последних матчей учитывать' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit должен быть целым числом' })
  @Min(1, { message: 'limit должен быть не меньше 1' })
  @Max(20, { message: 'limit должен быть не больше 20' })
  limit: number = 5;
}
