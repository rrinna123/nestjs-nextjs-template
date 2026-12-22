import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Match } from '@modules/matches/match.entities.js';

export const MODEL_STATUSES = ['training', 'ready', 'failed'] as const;
export type ModelStatus = (typeof MODEL_STATUSES)[number];
export const RUN_STATUSES = ['pending', 'running', 'completed', 'completed_with_errors', 'failed'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

/** NUMERIC приходит из PostgreSQL строкой: переводим в число при чтении. */
const decimal = { to: (value: number) => value, from: (value: string | null) => (value === null ? null : Number(value)) };

/** Версия модели: алгоритм, его параметры и результат проверки точности. */
@Entity('model_versions')
export class ModelVersion {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ name: 'model_code', type: 'varchar', length: 30 }) modelCode: string;
  @Column({ type: 'integer' }) version: number;
  @Column({ type: 'jsonb' }) params: Record<string, number>;
  @Column({ type: 'varchar', length: 20, default: 'training' }) status: ModelStatus;
  @Column({ name: 'is_active', type: 'boolean', default: false }) isActive: boolean;
  @Column({ name: 'trained_at', type: 'timestamptz', nullable: true }) trainedAt: Date | null;
  @Column({ name: 'data_from', type: 'date', nullable: true }) dataFrom: string | null;
  @Column({ name: 'data_to', type: 'date', nullable: true }) dataTo: string | null;
  @Column({ name: 'training_matches', type: 'integer', nullable: true }) trainingMatches: number | null;
  @Column({ type: 'jsonb', nullable: true }) report: Record<string, unknown> | null;
  @Column({ name: 'error_message', type: 'text', nullable: true }) errorMessage: string | null;
  @Column({ name: 'created_by', type: 'uuid', nullable: true }) createdBy: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

export interface RunError {
  matchId: number | null;
  message: string;
}

@Entity('prediction_runs')
export class PredictionRun {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ name: 'model_version_id', type: 'integer' }) modelVersionId: number;
  @ManyToOne(() => ModelVersion) @JoinColumn({ name: 'model_version_id' }) modelVersion: ModelVersion;
  @Column({ name: 'started_by', type: 'uuid', nullable: true }) startedBy: string | null;
  @Column({ name: 'competition_id', type: 'integer', nullable: true }) competitionId: number | null;
  @Column({ name: 'match_ids', type: 'integer', array: true, nullable: true }) matchIds: number[] | null;
  @Column({ type: 'varchar', length: 30, default: 'pending' }) status: RunStatus;
  @Column({ name: 'total_count', type: 'integer', default: 0 }) totalCount: number;
  @Column({ name: 'created_count', type: 'integer', default: 0 }) createdCount: number;
  @Column({ name: 'skipped_count', type: 'integer', default: 0 }) skippedCount: number;
  @Column({ name: 'error_count', type: 'integer', default: 0 }) errorCount: number;
  @Column({ type: 'jsonb', default: () => "'[]'" }) errors: RunError[];
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @Column({ name: 'started_at', type: 'timestamptz', nullable: true }) startedAt: Date | null;
  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true }) finishedAt: Date | null;
}

export interface ScoreProbability {
  home: number;
  away: number;
  probability: number;
}

@Entity('predictions')
export class Prediction {
  @PrimaryGeneratedColumn('identity', { type: 'bigint' }) id: string;
  @Column({ name: 'match_id', type: 'integer' }) matchId: number;
  @ManyToOne(() => Match, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'match_id' }) match: Match;
  @Column({ name: 'model_version_id', type: 'integer' }) modelVersionId: number;
  @ManyToOne(() => ModelVersion) @JoinColumn({ name: 'model_version_id' }) modelVersion: ModelVersion;
  @Column({ name: 'run_id', type: 'integer', nullable: true }) runId: number | null;
  @Column({ name: 'is_current', type: 'boolean', default: true }) isCurrent: boolean;
  @Column({ name: 'home_win_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) homeWinProb: number;
  @Column({ name: 'draw_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) drawProb: number;
  @Column({ name: 'away_win_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) awayWinProb: number;
  @Column({ name: 'expected_home_goals', type: 'numeric', precision: 5, scale: 3, transformer: decimal }) expectedHomeGoals: number;
  @Column({ name: 'expected_away_goals', type: 'numeric', precision: 5, scale: 3, transformer: decimal }) expectedAwayGoals: number;
  @Column({ name: 'over_1_5_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) over15Prob: number;
  @Column({ name: 'over_2_5_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) over25Prob: number;
  @Column({ name: 'over_3_5_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) over35Prob: number;
  @Column({ name: 'over_4_5_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) over45Prob: number;
  @Column({ name: 'both_teams_score_prob', type: 'numeric', precision: 6, scale: 5, transformer: decimal }) bothTeamsScoreProb: number;
  @Column({ name: 'top_scores', type: 'jsonb' }) topScores: ScoreProbability[];
  @Column({ type: 'jsonb' }) features: Record<string, Record<string, number | null>>;
  @Column({ type: 'jsonb', default: () => "'[]'" }) warnings: string[];
  @Column({ name: 'training_matches', type: 'integer' }) trainingMatches: number;
  @Column({ name: 'data_from', type: 'date', nullable: true }) dataFrom: string | null;
  @Column({ name: 'data_to', type: 'date', nullable: true }) dataTo: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
