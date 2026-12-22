import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { HistoryItem } from './ml-client.service.js';

export interface DatasetSummary {
  totalMatches: number;
  finished: number;
  usable: number;
  excludedAwarded: number;
  withHalfTime: number;
  withShots: number;
  withCorners: number;
  dateFrom: string | null;
  dateTo: string | null;
  byCompetition: { competitionId: number; name: string; usable: number; dateFrom: string | null; dateTo: string | null }[];
}

/**
 * Готовит выборку для модели: только сыгранные матчи с известным счётом.
 * Технические результаты исключаются: счёт 0:3 присуждён, а не забит.
 */
@Injectable()
export class HistoryService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** before — дата прогнозируемого матча: всё, что сыграно в этот день и позже, не попадает в выборку. */
  async load(options: { competitionId?: number; before?: string } = {}): Promise<HistoryItem[]> {
    const params: unknown[] = [];
    let filter = '';
    if (options.competitionId) {
      params.push(options.competitionId);
      filter += ` AND cs.competition_id = $${params.length}`;
    }
    if (options.before) {
      params.push(options.before);
      filter += ` AND m.match_date < $${params.length}`;
    }
    const rows: (HistoryItem & { date: Date | string })[] = await this.dataSource.query(
      `SELECT DISTINCT ON (m.match_date, m.home_team_id, m.away_team_id)
              m.id, cs.competition_id AS "competitionId", to_char(m.match_date, 'YYYY-MM-DD') AS date,
              m.home_team_id AS "homeTeamId", m.away_team_id AS "awayTeamId",
              m.home_score AS "homeGoals", m.away_score AS "awayGoals"
         FROM matches m JOIN competition_seasons cs ON cs.id = m.competition_season_id
        WHERE m.status = 'finished' AND NOT m.is_awarded
          AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL${filter}
        ORDER BY m.match_date, m.home_team_id, m.away_team_id, m.id`,
      params,
    );
    return rows.map((row) => ({ ...row, date: String(row.date) }));
  }

  async summary(): Promise<DatasetSummary> {
    const [totals] = await this.dataSource.query(`
      SELECT count(*)::int AS "totalMatches",
             count(*) FILTER (WHERE status = 'finished')::int AS finished,
             count(*) FILTER (WHERE status = 'finished' AND NOT is_awarded AND home_score IS NOT NULL)::int AS usable,
             count(*) FILTER (WHERE status = 'finished' AND is_awarded)::int AS "excludedAwarded",
             count(*) FILTER (WHERE status = 'finished' AND home_score_ht IS NOT NULL)::int AS "withHalfTime",
             to_char(min(match_date) FILTER (WHERE status = 'finished'), 'YYYY-MM-DD') AS "dateFrom",
             to_char(max(match_date) FILTER (WHERE status = 'finished'), 'YYYY-MM-DD') AS "dateTo",
             (SELECT count(DISTINCT match_id)::int FROM team_match_stats WHERE shots IS NOT NULL) AS "withShots",
             (SELECT count(DISTINCT match_id)::int FROM team_match_stats WHERE corners IS NOT NULL) AS "withCorners"
        FROM matches`);
    const byCompetition = await this.dataSource.query(`
      SELECT c.id AS "competitionId", c.name,
             count(m.id) FILTER (WHERE m.status = 'finished' AND NOT m.is_awarded)::int AS usable,
             to_char(min(m.match_date), 'YYYY-MM-DD') AS "dateFrom", to_char(max(m.match_date), 'YYYY-MM-DD') AS "dateTo"
        FROM competitions c
        JOIN competition_seasons cs ON cs.competition_id = c.id
        JOIN matches m ON m.competition_season_id = cs.id
       GROUP BY c.id ORDER BY c.name`);
    return { ...totals, byCompetition };
  }
}
