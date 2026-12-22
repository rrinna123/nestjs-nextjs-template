import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsBoolean, IsIn, IsInt, IsObject, IsOptional, Matches, Max, Min, ValidateBy,
} from 'class-validator';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { MatchDto } from '@modules/matches/dto/match.dto.js';
import { MODEL_STATUSES, RUN_STATUSES, type ModelStatus, type RunStatus } from '../prediction.entities.js';

/** Объект «название параметра → число», не больше 20 ключей. */
function IsNumberRecord() {
  return ValidateBy({
    name: 'isNumberRecord',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'object' && value !== null && Object.keys(value).length <= 20 &&
        Object.entries(value).every(([key, item]) => /^[a-zA-Z]{1,40}$/.test(key) && typeof item === 'number' && Number.isFinite(item)),
      defaultMessage: () => 'Параметры модели должны быть числами',
    },
  });
}

export class GeneratePredictionsDto {
  @ApiProperty({ required: false, description: 'Только матчи этого соревнования' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'competitionId должен быть целым числом' })
  @Min(1, { message: 'competitionId должен быть положительным' })
  competitionId?: number;

  @ApiProperty({ required: false, type: [Number], description: 'Конкретные матчи. По умолчанию все предстоящие' })
  @IsOptional()
  @IsArray({ message: 'matchIds должен быть списком' })
  @ArrayNotEmpty({ message: 'Укажите хотя бы один матч' })
  @ArrayMaxSize(500, { message: 'Не больше 500 матчей за раз' })
  @ArrayUnique({ message: 'Матчи не должны повторяться' })
  @IsInt({ each: true, message: 'ID матчей должны быть целыми числами' })
  @Min(1, { each: true, message: 'ID матчей должны быть положительными' })
  matchIds?: number[];
}

export class CreateModelVersionDto {
  @ApiProperty({ example: 'dixon_coles', description: 'Код модели из GET /admin/models/catalog' })
  @Matches(/^[a-z_]{2,30}$/, { message: 'Неверный код модели' })
  modelCode: string;

  @ApiProperty({ required: false, example: { halfLifeDays: 180 }, description: 'Параметры модели. Пропущенные берутся по умолчанию' })
  @IsOptional()
  @IsObject({ message: 'params должен быть объектом' })
  @IsNumberRecord()
  params: Record<string, number> = {};

  @ApiProperty({ required: false, default: false, description: 'Сделать активной после успешной проверки' })
  @IsOptional()
  @IsBoolean({ message: 'activate должен быть true или false' })
  activate: boolean = false;
}

export class PredictionsQueryDto extends PaginationQueryDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'matchId должен быть целым числом' })
  @Min(1)
  @Max(2_147_483_647)
  matchId?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'modelVersionId должен быть целым числом' })
  @Min(1)
  @Max(2_147_483_647)
  modelVersionId?: number;

  @ApiProperty({ required: false, description: 'true — только актуальные прогнозы' })
  @IsOptional()
  @IsIn(['true', 'false'], { message: 'current должен быть true или false' })
  current?: 'true' | 'false';
}

export class RunsQueryDto extends PaginationQueryDto {
  @ApiProperty({ enum: RUN_STATUSES, required: false })
  @IsOptional()
  @IsIn(RUN_STATUSES, { message: 'Неизвестный статус' })
  status?: RunStatus;
}

export class ModelVersionDto {
  @ApiProperty() id: number;
  @ApiProperty({ example: 'dixon_coles' }) modelCode: string;
  @ApiProperty({ example: 'Диксон — Коулз' }) modelName: string;
  @ApiProperty() version: number;
  @ApiProperty({ example: { windowDays: 730 } }) params: Record<string, number>;
  @ApiProperty({ enum: MODEL_STATUSES }) status: ModelStatus;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: Date, nullable: true }) trainedAt: Date | null;
  @ApiProperty({ type: String, nullable: true }) dataFrom: string | null;
  @ApiProperty({ type: String, nullable: true }) dataTo: string | null;
  @ApiProperty({ type: Number, nullable: true }) trainingMatches: number | null;
  @ApiProperty({ nullable: true, description: 'Отчёт о точности: metrics, baseline, calibration, byCompetition' })
  report: Record<string, unknown> | null;
  @ApiProperty({ type: String, nullable: true }) errorMessage: string | null;
  @ApiProperty() createdAt: Date;
}

export class ModelCatalogItemDto {
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty() defaultParams: Record<string, number>;
}

export class ModelCatalogDto {
  @ApiProperty({ description: 'Python-сервис отвечает' }) available: boolean;
  @ApiProperty({ type: String, nullable: true }) version: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Почему сервис недоступен' }) error: string | null;
  @ApiProperty({ type: [ModelCatalogItemDto] }) models: ModelCatalogItemDto[];
}

export class RunErrorDto {
  @ApiProperty({ type: Number, nullable: true }) matchId: number | null;
  @ApiProperty() message: string;
}

export class PredictionRunDto {
  @ApiProperty() id: number;
  @ApiProperty() modelVersionId: number;
  @ApiProperty() modelName: string;
  @ApiProperty({ type: Number, nullable: true }) competitionId: number | null;
  @ApiProperty({ enum: RUN_STATUSES }) status: RunStatus;
  @ApiProperty() totalCount: number;
  @ApiProperty() createdCount: number;
  @ApiProperty() skippedCount: number;
  @ApiProperty() errorCount: number;
  @ApiProperty({ type: [RunErrorDto] }) errors: RunErrorDto[];
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: Date, nullable: true }) finishedAt: Date | null;
}

export class OutcomeProbabilitiesDto {
  @ApiProperty() home: number;
  @ApiProperty() draw: number;
  @ApiProperty() away: number;
}

export class TotalDto {
  @ApiProperty({ example: 2.5 }) line: number;
  @ApiProperty({ description: 'Вероятность ТБ' }) over: number;
  @ApiProperty({ description: 'Вероятность ТМ' }) under: number;
}

export class ScoreDto {
  @ApiProperty() home: number;
  @ApiProperty() away: number;
  @ApiProperty() probability: number;
}

export class PredictionDto {
  @ApiProperty() id: string;
  @ApiProperty() matchId: number;
  @ApiProperty() isCurrent: boolean;
  @ApiProperty({ description: 'Прогноз сделан до начала матча' }) madeBeforeKickoff: boolean;
  @ApiProperty({ type: OutcomeProbabilitiesDto }) outcome: OutcomeProbabilitiesDto;
  @ApiProperty() expectedGoals: { home: number; away: number };
  @ApiProperty({ type: [TotalDto] }) totals: TotalDto[];
  @ApiProperty() bothTeamsScore: number;
  @ApiProperty({ type: [ScoreDto], description: 'Три самых вероятных счёта' }) topScores: ScoreDto[];
  @ApiProperty({ description: 'Признаки команд, по которым строился прогноз' }) features: Record<string, Record<string, number | null>>;
  @ApiProperty({ type: [String] }) warnings: string[];
  @ApiProperty() model: { id: number; code: string; name: string; version: number };
  @ApiProperty() trainingData: { matches: number; dateFrom: string | null; dateTo: string | null };
  @ApiProperty() createdAt: Date;
}

export class PredictionHistoryItemDto extends PredictionDto {
  @ApiProperty({ type: MatchDto }) match: MatchDto;
}

export class DatasetCompetitionDto {
  @ApiProperty() competitionId: number;
  @ApiProperty() name: string;
  @ApiProperty() usable: number;
  @ApiProperty({ type: String, nullable: true }) dateFrom: string | null;
  @ApiProperty({ type: String, nullable: true }) dateTo: string | null;
}

export class DatasetSummaryDto {
  @ApiProperty() totalMatches: number;
  @ApiProperty() finished: number;
  @ApiProperty({ description: 'Попадают в выборку модели' }) usable: number;
  @ApiProperty({ description: 'Технические результаты, исключены' }) excludedAwarded: number;
  @ApiProperty() withHalfTime: number;
  @ApiProperty() withShots: number;
  @ApiProperty() withCorners: number;
  @ApiProperty({ type: String, nullable: true }) dateFrom: string | null;
  @ApiProperty({ type: String, nullable: true }) dateTo: string | null;
  @ApiProperty({ type: [DatasetCompetitionDto] }) byCompetition: DatasetCompetitionDto[];
}
