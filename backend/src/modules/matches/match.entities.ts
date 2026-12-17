import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { CompetitionSeason, Country } from '@modules/competitions/competition.entities.js';
import { FootballDataSource } from '@modules/imports/data-source.entity.js';

export const MATCH_STATUSES = ['scheduled', 'live', 'finished', 'postponed', 'cancelled'] as const;
export type MatchStatus = (typeof MATCH_STATUSES)[number];

@Entity('teams')
export class Team {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ name: 'country_id', type: 'integer' }) countryId: number;
  @ManyToOne(() => Country) @JoinColumn({ name: 'country_id' }) country: Country;
  @Column({ type: 'varchar', length: 150 }) name: string;
  @Column({ name: 'short_name', type: 'varchar', length: 50, nullable: true }) shortName: string | null;
  @Column({ name: 'logo_url', type: 'text', nullable: true }) logoUrl: string | null;
  @Column({ name: 'manually_edited', type: 'boolean', default: false }) manuallyEdited: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

@Entity('matches')
export class Match {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ name: 'competition_season_id', type: 'integer' }) competitionSeasonId: number;
  @ManyToOne(() => CompetitionSeason) @JoinColumn({ name: 'competition_season_id' }) competitionSeason: CompetitionSeason;
  @Column({ name: 'home_team_id', type: 'integer' }) homeTeamId: number;
  @ManyToOne(() => Team) @JoinColumn({ name: 'home_team_id' }) homeTeam: Team;
  @Column({ name: 'away_team_id', type: 'integer' }) awayTeamId: number;
  @ManyToOne(() => Team) @JoinColumn({ name: 'away_team_id' }) awayTeam: Team;
  @Column({ name: 'source_id', type: 'integer' }) sourceId: number;
  @ManyToOne(() => FootballDataSource) @JoinColumn({ name: 'source_id' }) source: FootballDataSource;
  @Column({ name: 'source_match_id', type: 'varchar', length: 250 }) sourceMatchId: string;
  @Column({ name: 'match_date', type: 'date' }) matchDate: string;
  @Column({ name: 'kickoff_at', type: 'timestamptz', nullable: true }) kickoffAt: Date | null;
  @Column({ type: 'smallint', nullable: true }) matchday: number | null;
  @Column({ type: 'varchar', length: 150, nullable: true }) venue: string | null;
  @Column({ type: 'varchar', length: 20, default: 'scheduled' }) status: MatchStatus;
  /** Технический результат: счёт присуждён, а не сыгран. */
  @Column({ name: 'is_awarded', type: 'boolean', default: false }) isAwarded: boolean;
  @Column({ name: 'home_score', type: 'smallint', nullable: true }) homeScore: number | null;
  @Column({ name: 'away_score', type: 'smallint', nullable: true }) awayScore: number | null;
  @Column({ name: 'home_score_ht', type: 'smallint', nullable: true }) homeScoreHt: number | null;
  @Column({ name: 'away_score_ht', type: 'smallint', nullable: true }) awayScoreHt: number | null;
  /** Исправлено вручную: импорт такую запись не перезаписывает. */
  @Column({ name: 'manually_edited', type: 'boolean', default: false }) manuallyEdited: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

/** Статистика матча. openfootball её не содержит, таблица ждёт следующий источник. */
@Entity('team_match_stats')
export class TeamMatchStats {
  @PrimaryColumn({ name: 'match_id', type: 'integer' }) matchId: number;
  @PrimaryColumn({ name: 'team_id', type: 'integer' }) teamId: number;
  @Column({ name: 'possession_pct', type: 'smallint', nullable: true }) possessionPct: number | null;
  @Column({ type: 'smallint', nullable: true }) shots: number | null;
  @Column({ name: 'shots_on_target', type: 'smallint', nullable: true }) shotsOnTarget: number | null;
  @Column({ type: 'smallint', nullable: true }) corners: number | null;
  @Column({ name: 'yellow_cards', type: 'smallint', nullable: true }) yellowCards: number | null;
  @Column({ name: 'red_cards', type: 'smallint', nullable: true }) redCards: number | null;
}
