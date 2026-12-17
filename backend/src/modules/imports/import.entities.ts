import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { FootballDataSource } from './data-source.entity.js';

export { FootballDataSource };

export const IMPORT_STATUSES = ['pending', 'running', 'completed', 'completed_with_errors', 'failed'] as const;
export type ImportStatus = (typeof IMPORT_STATUSES)[number];
export const IMPORT_ORIGINS = ['snapshot', 'github'] as const;
export type ImportOrigin = (typeof IMPORT_ORIGINS)[number];

/** Запуск импорта. Таблица сохранила имя import_runs из исходной схемы. */
@Entity('import_runs')
export class ImportJob {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ name: 'source_id', type: 'integer' }) sourceId: number;
  @ManyToOne(() => FootballDataSource) @JoinColumn({ name: 'source_id' }) source: FootballDataSource;
  @Column({ name: 'started_by', type: 'uuid', nullable: true }) startedBy: string | null;
  @Column({ type: 'varchar', length: 20 }) origin: ImportOrigin;
  @Column({ type: 'text', array: true }) datasets: string[];
  @Column({ type: 'varchar', length: 30, default: 'pending' }) status: ImportStatus;
  @Column({ name: 'total_count', type: 'integer', default: 0 }) totalCount: number;
  @Column({ name: 'created_count', type: 'integer', default: 0 }) createdCount: number;
  @Column({ name: 'updated_count', type: 'integer', default: 0 }) updatedCount: number;
  @Column({ name: 'skipped_count', type: 'integer', default: 0 }) skippedCount: number;
  @Column({ name: 'error_count', type: 'integer', default: 0 }) errorCount: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @Column({ name: 'started_at', type: 'timestamptz', nullable: true }) startedAt: Date | null;
  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true }) finishedAt: Date | null;
}

@Entity('import_errors')
export class ImportError {
  @PrimaryGeneratedColumn('identity', { type: 'bigint' }) id: string;
  @Column({ name: 'run_id', type: 'integer' }) runId: number;
  @Column({ name: 'source_file', type: 'varchar', length: 255, nullable: true }) sourceFile: string | null;
  @Column({ name: 'line_number', type: 'integer', nullable: true }) lineNumber: number | null;
  @Column({ name: 'raw_record', type: 'text', nullable: true }) rawRecord: string | null;
  @Column({ type: 'text' }) message: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
