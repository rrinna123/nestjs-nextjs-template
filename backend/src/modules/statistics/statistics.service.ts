import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { toMatchDto } from '@modules/matches/dto/match.dto.js';
import { MatchesService } from '@modules/matches/matches.service.js';
import type { StatisticsDto, StatisticsQueryDto, TeamRateDto } from './statistics.dto.js';

/** Команде нужно столько матчей, чтобы попасть в рейтинги атаки и защиты. */
const MIN_TEAM_MATCHES = 5;

/**
 * Статистика по сыгранным матчам. Технические результаты не учитываются:
 * их счёт присуждён, а не забит.
 */
@Injectable()
export class StatisticsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly matches: MatchesService,
  ) {}

  async get(query: StatisticsQueryDto): Promise<StatisticsDto> {
    const params: number[] = [];
    let filter = "m.status = 'finished' AND NOT m.is_awarded";
    if (query.competitionId) {
      params.push(query.competitionId);
      filter += ` AND cs.competition_id = $${params.length}`;
    }
    if (query.seasonId) {
      params.push(query.seasonId);
      filter += ` AND cs.season_id = $${params.length}`;
    }
    const from = `FROM matches m JOIN competition_seasons cs ON cs.id = m.competition_season_id WHERE ${filter}`;
    const run = <T>(sql: string): Promise<T[]> => this.dataSource.query(sql, params);

    const [totals] = await run<Record<string, number | string | null>>(`
      SELECT count(*)::int AS matches,
             coalesce(sum(home_score + away_score), 0)::int AS goals,
             round(avg(home_score + away_score), 2)::float AS "goalsPerMatch",
             round(avg((home_score > away_score)::int), 3)::float AS "homeWinShare",
             round(avg((home_score = away_score)::int), 3)::float AS "drawShare",
             round(avg((home_score < away_score)::int), 3)::float AS "awayWinShare",
             round(avg((home_score + away_score > 2)::int), 3)::float AS "over25Share",
             round(avg((home_score > 0 AND away_score > 0)::int), 3)::float AS "bothTeamsScoredShare",
             round(avg((home_score = 0 OR away_score = 0)::int), 3)::float AS "cleanSheetShare",
             round(sum(home_score_ht + away_score_ht)::numeric
                   / nullif(sum(home_score + away_score) FILTER (WHERE home_score_ht IS NOT NULL), 0), 3)::float AS "firstHalfGoalsShare",
             to_char(min(match_date), 'YYYY-MM-DD') AS "dateFrom",
             to_char(max(match_date), 'YYYY-MM-DD') AS "dateTo"
      ${from}`);
    const scores = await run<{ home: number; away: number; count: number }>(`
      SELECT home_score AS home, away_score AS away, count(*)::int AS count
      ${from} GROUP BY home_score, away_score ORDER BY count DESC, home_score + away_score, home_score DESC LIMIT 8`);
    const byMonth = await run<{ month: string; matches: number; goals: number; goalsPerMatch: number }>(`
      SELECT to_char(match_date, 'YYYY-MM') AS month, count(*)::int AS matches,
             sum(home_score + away_score)::int AS goals, round(avg(home_score + away_score), 2)::float AS "goalsPerMatch"
      ${from} GROUP BY 1 ORDER BY 1`);
    const rates = await run<{ id: number; name: string; shortName: string | null; logoUrl: string | null; played: number; scored: number; conceded: number }>(`
      WITH sides AS (
        SELECT m.home_team_id AS team_id, m.home_score AS scored, m.away_score AS conceded ${from}
        UNION ALL
        SELECT m.away_team_id, m.away_score, m.home_score ${from}
      )
      SELECT t.id, t.name, t.short_name AS "shortName", t.logo_url AS "logoUrl",
             count(*)::int AS played, sum(scored)::int AS scored, sum(conceded)::int AS conceded
        FROM sides JOIN teams t ON t.id = sides.team_id
       GROUP BY t.id HAVING count(*) >= ${MIN_TEAM_MATCHES}`);
    const rank = (key: 'scored' | 'conceded', direction: 1 | -1): TeamRateDto[] =>
      rates
        .map((row) => ({
          team: { id: row.id, name: row.name, shortName: row.shortName ?? row.name, logoUrl: row.logoUrl },
          played: row.played,
          goals: row[key],
          perMatch: Math.round((row[key] / row.played) * 100) / 100,
        }))
        .sort((a, b) => direction * (b.perMatch - a.perMatch) || a.team.name.localeCompare(b.team.name))
        .slice(0, 5);

    const topMatches = async (order: string) => {
      const ids = await run<{ id: number }>(`SELECT m.id ${from} ORDER BY ${order}, m.match_date DESC, m.id LIMIT 5`);
      if (!ids.length) return [];
      const items = await this.matches.baseQuery().where('m.id IN (:...ids)', { ids: ids.map((row) => row.id) }).getMany();
      return ids.map((row) => toMatchDto(items.find((item) => item.id === row.id)!));
    };

    return {
      totals: totals as unknown as StatisticsDto['totals'],
      scores,
      byMonth,
      bestAttack: rank('scored', 1),
      bestDefence: rank('conceded', -1),
      highestScoring: await topMatches('m.home_score + m.away_score DESC'),
      biggestWins: await topMatches('abs(m.home_score - m.away_score) DESC, m.home_score + m.away_score DESC'),
    };
  }
}
