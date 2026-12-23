import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { toPage } from '@common/http/pagination.js';
import { CompetitionsService } from '@modules/competitions/competitions.service.js';
import { toFormMatch } from '@modules/matches/match-analytics.service.js';
import { toMatchDto } from '@modules/matches/dto/match.dto.js';
import type { Match } from '@modules/matches/match.entities.js';
import { MatchesService } from '@modules/matches/matches.service.js';
import type { TeamDetailsDto, TeamListItemDto, TeamSeasonDto, TeamsQueryDto, TeamSummaryDto } from './teams.dto.js';

@Injectable()
export class TeamsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly matches: MatchesService,
    private readonly competitions: CompetitionsService,
  ) {}

  async findAll(query: TeamsQueryDto) {
    const params: unknown[] = [];
    const filters: string[] = [];
    if (query.search?.trim()) {
      params.push(`%${query.search.trim().replace(/[\\%_]/g, '\\$&')}%`);
      filters.push(`t.name ILIKE $${params.length}`);
    }
    if (query.competitionId) {
      params.push(query.competitionId);
      filters.push(`EXISTS (SELECT 1 FROM matches fm JOIN competition_seasons fcs ON fcs.id = fm.competition_season_id
                     WHERE fcs.competition_id = $${params.length} AND t.id IN (fm.home_team_id, fm.away_team_id))`);
    }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    const [{ total }] = await this.dataSource.query(`SELECT count(*)::int AS total FROM teams t ${where}`, params);
    const direction = query.order === 'desc' ? 'DESC' : 'ASC';
    const rows: (TeamListItemDto & { shortName: string | null })[] = await this.dataSource.query(
      `SELECT t.id, t.name, t.short_name AS "shortName", t.logo_url AS "logoUrl", co.name AS country,
              (SELECT count(*)::int FROM matches pm WHERE pm.status = 'finished' AND t.id IN (pm.home_team_id, pm.away_team_id)) AS played,
              coalesce((SELECT json_agg(DISTINCT jsonb_build_object('id', c.id, 'name', c.name))
                          FROM matches cm
                          JOIN competition_seasons ccs ON ccs.id = cm.competition_season_id
                          JOIN competitions c ON c.id = ccs.competition_id
                         WHERE t.id IN (cm.home_team_id, cm.away_team_id)), '[]') AS competitions
         FROM teams t JOIN countries co ON co.id = t.country_id
         ${where}
        ORDER BY t.name ${direction}, t.id
        LIMIT ${query.limit} OFFSET ${(query.page - 1) * query.limit}`,
      params,
    );
    return toPage(rows.map((row) => ({ ...row, shortName: row.shortName ?? row.name })), total, query);
  }

  async findOne(id: number): Promise<TeamDetailsDto> {
    const [team]: { id: number; name: string; shortName: string | null; logoUrl: string | null; country: string }[] =
      await this.dataSource.query(
        `SELECT t.id, t.name, t.short_name AS "shortName", t.logo_url AS "logoUrl", co.name AS country
           FROM teams t JOIN countries co ON co.id = t.country_id WHERE t.id = $1`,
        [id],
      );
    if (!team) throw new ApiError(HttpStatus.NOT_FOUND, 'TEAM_NOT_FOUND', 'Команда не найдена');

    const played = await this.matches
      .baseQuery()
      .where("m.status = 'finished' AND (m.homeTeamId = :id OR m.awayTeamId = :id)", { id })
      .orderBy('m.matchDate', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .getMany();
    const upcoming = await this.matches
      .baseQuery()
      .where("m.status = 'scheduled' AND (m.homeTeamId = :id OR m.awayTeamId = :id)", { id })
      .andWhere('coalesce(m.kickoffAt, CAST(m.matchDate AS timestamptz)) > now()')
      .orderBy('m.matchDate', 'ASC')
      .addOrderBy('m.kickoffAt', 'ASC')
      .take(5)
      .getMany();

    return {
      ...team,
      shortName: team.shortName ?? team.name,
      overall: summarize(played, id),
      home: summarize(played.filter((m) => m.homeTeamId === id), id),
      away: summarize(played.filter((m) => m.awayTeamId === id), id),
      seasons: await this.seasons(id),
      recent: played.slice(0, 10).map((m) => toFormMatch(m, id)),
      upcoming: upcoming.map((m) => toMatchDto(m)),
    };
  }

  /** Место команды в каждом сезоне, где она играла, по той же таблице, что на странице соревнований. */
  private async seasons(teamId: number): Promise<TeamSeasonDto[]> {
    const rows: { competitionId: number; competitionName: string; seasonId: number; seasonName: string }[] = await this.dataSource.query(
      `SELECT DISTINCT c.id AS "competitionId", c.name AS "competitionName", s.id AS "seasonId", s.name AS "seasonName", s.start_year
         FROM matches m
         JOIN competition_seasons cs ON cs.id = m.competition_season_id
         JOIN competitions c ON c.id = cs.competition_id
         JOIN seasons s ON s.id = cs.season_id
        WHERE $1 IN (m.home_team_id, m.away_team_id)
        ORDER BY s.start_year DESC, c.name`,
      [teamId],
    );
    return Promise.all(
      rows.map(async (row) => {
        const table = await this.competitions.findStandings(row.competitionId, row.seasonId);
        const own = table.find((item) => item.team.id === teamId);
        return {
          competition: { id: row.competitionId, name: row.competitionName },
          season: { id: row.seasonId, name: row.seasonName },
          position: own?.position ?? null,
          teamsCount: table.length,
          played: own?.played ?? 0,
          points: own?.points ?? 0,
          goalsFor: own?.goalsFor ?? 0,
          goalsAgainst: own?.goalsAgainst ?? 0,
        };
      }),
    );
  }
}

function summarize(matches: Match[], teamId: number): TeamSummaryDto {
  const items = matches.map((m) => toFormMatch(m, teamId));
  const n = items.length;
  const count = (test: (item: (typeof items)[number]) => boolean) => items.filter(test).length;
  const won = count((i) => i.outcome === 'win');
  const drawn = count((i) => i.outcome === 'draw');
  const goalsFor = items.reduce((sum, i) => sum + i.goalsFor, 0);
  const goalsAgainst = items.reduce((sum, i) => sum + i.goalsAgainst, 0);
  const share = (value: number) => (n ? Math.round((value / n) * 1000) / 1000 : null);
  const average = (value: number) => (n ? Math.round((value / n) * 100) / 100 : null);
  return {
    played: n,
    won,
    drawn,
    lost: n - won - drawn,
    goalsFor,
    goalsAgainst,
    points: 3 * won + drawn,
    pointsPerGame: average(3 * won + drawn),
    goalsForAvg: average(goalsFor),
    goalsAgainstAvg: average(goalsAgainst),
    cleanSheets: count((i) => i.goalsAgainst === 0),
    bothTeamsScoredShare: share(count((i) => i.goalsFor > 0 && i.goalsAgainst > 0)),
    over25Share: share(count((i) => i.goalsFor + i.goalsAgainst > 2.5)),
  };
}
