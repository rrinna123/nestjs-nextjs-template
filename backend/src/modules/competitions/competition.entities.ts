import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('countries')
export class Country {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ type: 'varchar', length: 100, unique: true }) name: string;
  @Column({ type: 'varchar', length: 10, unique: true }) code: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

@Entity('competitions')
export class Competition {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ name: 'country_id', type: 'integer', nullable: true }) countryId: number | null;
  @ManyToOne(() => Country) @JoinColumn({ name: 'country_id' }) country: Country | null;
  @Column({ type: 'varchar', length: 30, unique: true }) code: string;
  @Column({ type: 'varchar', length: 150 }) name: string;
  @Column({ type: 'varchar', length: 20 }) type: 'league' | 'cup' | 'international';
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

@Entity('seasons')
export class Season {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ type: 'varchar', length: 20, unique: true }) name: string;
  @Column({ name: 'start_year', type: 'smallint' }) startYear: number;
  @Column({ name: 'end_year', type: 'smallint' }) endYear: number;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}

/** Розыгрыш соревнования в конкретном сезоне: к нему привязаны матчи. */
@Entity('competition_seasons')
export class CompetitionSeason {
  @PrimaryGeneratedColumn('identity', { type: 'integer' }) id: number;
  @Column({ name: 'competition_id', type: 'integer' }) competitionId: number;
  @ManyToOne(() => Competition) @JoinColumn({ name: 'competition_id' }) competition: Competition;
  @Column({ name: 'season_id', type: 'integer' }) seasonId: number;
  @ManyToOne(() => Season) @JoinColumn({ name: 'season_id' }) season: Season;
  @Column({ name: 'start_date', type: 'date', nullable: true }) startDate: string | null;
  @Column({ name: 'end_date', type: 'date', nullable: true }) endDate: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' }) updatedAt: Date;
}
