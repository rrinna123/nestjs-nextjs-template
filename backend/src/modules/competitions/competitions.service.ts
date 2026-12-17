import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { type Page, type PaginationQueryDto, toPage } from '@common/http/pagination.js';
import { Competition, CompetitionSeason } from './competition.entities.js';
import type { CompetitionDto, CompetitionsQueryDto, SeasonDto, StandingDto } from './competitions.dto.js';

@Injectable()
export class CompetitionsService {
  constructor(
    @InjectRepository(Competition) private readonly competitions: Repository<Competition>,
    @InjectRepository(CompetitionSeason) private readonly competitionSeasons: Repository<CompetitionSeason>,
  ) {}

  async findAll(query: CompetitionsQueryDto): Promise<Page<CompetitionDto>> {
    const search = query.search?.trim().replace(/[\\%_]/g, '\\$&');
    const [items, total] = await this.competitions.findAndCount({
      where: search ? { name: ILike(`%${search}%`) } : {},
      relations: { country: true },
      order: { [query.sort]: query.order ?? 'asc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return toPage(
      items.map(({ id, code, name, type, country }) => ({ id, code, name, type, country: country?.name ?? null })),
      total,
      query,
    );
  }

  async findSeasons(competitionId: number, query: PaginationQueryDto): Promise<Page<SeasonDto>> {
    await this.assertExists(competitionId);
    const [items, total] = await this.competitionSeasons.findAndCount({
      where: { competitionId },
      relations: { season: true },
      order: { season: { startYear: query.order ?? 'desc' } },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return toPage(
      items.map(({ season, startDate, endDate }) => ({ id: season.id, name: season.name, startDate, endDate })),
      total,
      query,
    );
  }

  /** Таблица считается по сыгранным матчам: 3 очка за победу, 1 за ничью. */
  async findStandings(competitionId: number, seasonId: number): Promise<StandingDto[]> {
    const competitionSeason = await this.competitionSeasons.findOneBy({ competitionId, seasonId });
    if (!competitionSeason) {
      throw new ApiError(HttpStatus.NOT_FOUND, 'SEASON_NOT_FOUND', 'Сезон соревнования не найден');
    }
    const rows: (Omit<StandingDto, 'position' | 'team'> & { id: number; name: string; shortName: string | null; logoUrl: string | null })[] =
      await this.competitionSeasons.query(
        `WITH results AS (
           SELECT home_team_id AS team_id, home_score AS gf, away_score AS ga
             FROM matches WHERE competition_season_id = $1 AND status = 'finished'
           UNION ALL
           SELECT away_team_id, away_score, home_score
             FROM matches WHERE competition_season_id = $1 AND status = 'finished'
         )
         SELECT t.id, t.name, t.short_name AS "shortName", t.logo_url AS "logoUrl",
                count(*)::int AS played,
                count(*) FILTER (WHERE gf > ga)::int AS won,
                count(*) FILTER (WHERE gf = ga)::int AS drawn,
                count(*) FILTER (WHERE gf < ga)::int AS lost,
                sum(gf)::int AS "goalsFor",
                sum(ga)::int AS "goalsAgainst",
                (3 * count(*) FILTER (WHERE gf > ga) + count(*) FILTER (WHERE gf = ga))::int AS points
           FROM results r JOIN teams t ON t.id = r.team_id
          GROUP BY t.id
          ORDER BY points DESC, sum(gf) - sum(ga) DESC, sum(gf) DESC, t.name`,
        [competitionSeason.id],
      );
    return rows.map(({ id, name, shortName, logoUrl, ...stats }, index) => ({
      position: index + 1,
      team: { id, name, shortName: shortName ?? name, logoUrl },
      ...stats,
    }));
  }

  private async assertExists(id: number): Promise<void> {
    if (!(await this.competitions.existsBy({ id }))) {
      throw new ApiError(HttpStatus.NOT_FOUND, 'COMPETITION_NOT_FOUND', 'Соревнование не найдено');
    }
  }
}
