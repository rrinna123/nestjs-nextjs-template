import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { IMPORT_ORIGINS, IMPORT_STATUSES, type ImportOrigin, type ImportStatus } from '../import.entities.js';
import { DATASET_KEYS } from '../openfootball/datasets.js';

export class StartImportDto {
  @ApiProperty({
    enum: IMPORT_ORIGINS, default: 'snapshot', required: false,
    description: 'snapshot — файлы из репозитория проекта, github — свежая версия с GitHub',
  })
  @IsOptional()
  @IsIn(IMPORT_ORIGINS, { message: 'origin должен быть snapshot или github' })
  origin: ImportOrigin = 'snapshot';

  @ApiProperty({ enum: DATASET_KEYS, isArray: true, required: false, description: 'По умолчанию все наборы' })
  @IsOptional()
  @IsIn(DATASET_KEYS, { each: true, message: `Доступные наборы: ${DATASET_KEYS.join(', ')}` })
  @ArrayUnique({ message: 'Наборы не должны повторяться' })
  @ArrayNotEmpty({ message: 'Выберите хотя бы один набор' })
  @IsArray({ message: 'datasets должен быть списком' })
  datasets?: string[];
}

export class ImportsQueryDto extends PaginationQueryDto {
  @ApiProperty({ enum: IMPORT_STATUSES, required: false })
  @IsOptional()
  @IsIn(IMPORT_STATUSES, { message: 'Неизвестный статус импорта' })
  status?: ImportStatus;
}

export class DatasetDto {
  @ApiProperty({ example: 'ua1-2024-25' }) key: string;
  @ApiProperty() title: string;
  @ApiProperty() file: string;
}

export class ImportJobDto {
  @ApiProperty() id: number;
  @ApiProperty({ enum: IMPORT_ORIGINS }) origin: ImportOrigin;
  @ApiProperty({ type: [String] }) datasets: string[];
  @ApiProperty({ enum: IMPORT_STATUSES }) status: ImportStatus;
  @ApiProperty() totalCount: number;
  @ApiProperty() createdCount: number;
  @ApiProperty() updatedCount: number;
  @ApiProperty() skippedCount: number;
  @ApiProperty() errorCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: Date, nullable: true }) startedAt: Date | null;
  @ApiProperty({ type: Date, nullable: true }) finishedAt: Date | null;
}

export class ImportErrorDto {
  @ApiProperty() id: string;
  @ApiProperty({ type: String, nullable: true }) sourceFile: string | null;
  @ApiProperty({ type: Number, nullable: true }) lineNumber: number | null;
  @ApiProperty({ type: String, nullable: true }) rawRecord: string | null;
  @ApiProperty() message: string;
  @ApiProperty() createdAt: Date;
}
