import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type SelectQueryBuilder } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { type Page, toPage } from '@common/http/pagination.js';
import type { MatchesQueryDto } from './dto/match-query.dto.js';
import { type MatchDetailsDto, type MatchDto, toMatchDto } from './dto/match.dto.js';
import { Match } from './match.entities.js';

@Injectable()
export class MatchesService {
  constructor(@InjectRepository(Match) private readonly matches: Repository<Match>) {}

  async findAll(query: MatchesQueryDto): Promise<Page<MatchDto>> {
    const builder = this.baseQuery();
    if (query.competitionId) builder.andWhere('cs.competitionId = :competitionId', query);
    if (query.seasonId) builder.andWhere('cs.seasonId = :seasonId', query);
    if (query.teamId) builder.andWhere('(m.homeTeamId = :teamId OR m.awayTeamId = :teamId)', query);
    if (query.dateFrom) builder.andWhere('m.matchDate >= :dateFrom', query);
    if (query.dateTo) builder.andWhere('m.matchDate <= :dateTo', query);
    if (query.status) builder.andWhere('m.status = :status', query);

    const direction = query.order === 'asc' ? 'ASC' : 'DESC';
    if (query.sort === 'matchday') builder.addOrderBy('m.matchday', direction, 'NULLS LAST');
    const [items, total] = await builder
      .addOrderBy('m.matchDate', direction)
      .addOrderBy('m.kickoffAt', direction, 'NULLS LAST')
      .addOrderBy('m.id', direction)
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();
    return toPage(items.map((item) => toMatchDto(item)), total, query);
  }

  async findOne(id: number): Promise<MatchDetailsDto> {
    const match = await this.getEntity(id);
    return {
      ...toMatchDto(match),
      source: match.source.name,
      sourceMatchId: match.sourceMatchId,
      updatedAt: match.updatedAt,
    };
  }

  async getEntity(id: number): Promise<Match> {
    const match = await this.baseQuery()
      .innerJoinAndSelect('m.source', 'source')
      .where('m.id = :id', { id })
      .getOne();
    if (!match) throw new ApiError(HttpStatus.NOT_FOUND, 'MATCH_NOT_FOUND', 'Матч не найден');
    return match;
  }

  /** Запрос матчей со всеми связями, нужными для ответа. */
  baseQuery(): SelectQueryBuilder<Match> {
    return this.matches
      .createQueryBuilder('m')
      .innerJoinAndSelect('m.competitionSeason', 'cs')
      .innerJoinAndSelect('cs.competition', 'competition')
      .innerJoinAndSelect('cs.season', 'season')
      .innerJoinAndSelect('m.homeTeam', 'homeTeam')
      .innerJoinAndSelect('m.awayTeam', 'awayTeam');
  }
}
