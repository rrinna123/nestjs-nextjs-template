import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  FormMatchDto, HeadToHeadDto, MatchFormDto, MatchStatsDto, MetricDto, Outcome, SampleDto,
} from './dto/match-analytics.dto.js';
import { toMatchDto, toTeamDto } from './dto/match.dto.js';
import { type Match, TeamMatchStats } from './match.entities.js';
import { MatchesService } from './matches.service.js';

/** Только факты из базы. Прогнозов здесь нет: методика для них не определена. */
@Injectable()
export class MatchAnalyticsService {
  constructor(
    private readonly matches: MatchesService,
    @InjectRepository(TeamMatchStats) private readonly teamStats: Repository<TeamMatchStats>,
  ) {}

  async getForm(matchId: number, limit: number): Promise<MatchFormDto> {
    const match = await this.matches.getEntity(matchId);
    const [home, away] = await Promise.all([
      this.lastMatches(match.homeTeamId, match, limit),
      this.lastMatches(match.awayTeamId, match, limit),
    ]);
    return { limit, home, away };
  }

  async getStats(matchId: number, limit: number): Promise<MatchStatsDto> {
    const match = await this.matches.getEntity(matchId);
    const [home, away, stats] = await Promise.all([
      this.lastMatches(match.homeTeamId, match, limit),
      this.lastMatches(match.awayTeamId, match, limit),
      this.teamStats.findBy({ matchId }),
    ]);
    const homeStats = stats.find((item) => item.teamId === match.homeTeamId);
    const awayStats = stats.find((item) => item.teamId === match.awayTeamId);
    const matchMetric = (key: keyof Omit<TeamMatchStats, 'matchId' | 'teamId'>): MetricDto => ({
      key,
      home: homeStats?.[key] ?? null,
      away: awayStats?.[key] ?? null,
    });
    return {
      period: { limit, homeSample: toSample(home), awaySample: toSample(away), metrics: comparePeriod(home, away) },
      match: [
        { key: 'goals', home: match.homeScore, away: match.awayScore },
        { key: 'firstHalfGoals', home: match.homeScoreHt, away: match.awayScoreHt },
        {
          key: 'secondHalfGoals',
          home: subtract(match.homeScore, match.homeScoreHt),
          away: subtract(match.awayScore, match.awayScoreHt),
        },
        matchMetric('possessionPct'),
        matchMetric('shots'),
        matchMetric('shotsOnTarget'),
        matchMetric('corners'),
        matchMetric('yellowCards'),
        matchMetric('redCards'),
      ],
    };
  }

  async getHeadToHead(matchId: number, limit: number): Promise<HeadToHeadDto> {
    const match = await this.matches.getEntity(matchId);
    const played = await this.matches
      .baseQuery()
      .where("m.status = 'finished' AND m.matchDate < :date", { date: match.matchDate })
      .andWhere(
        '((m.homeTeamId = :home AND m.awayTeamId = :away) OR (m.homeTeamId = :away AND m.awayTeamId = :home))',
        { home: match.homeTeamId, away: match.awayTeamId },
      )
      .orderBy('m.matchDate', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .getMany();
    const outcomes = played.map((item) => toFormMatch(item, match.homeTeamId).outcome);
    const count = (outcome: Outcome) => outcomes.filter((item) => item === outcome).length;
    return {
      total: played.length,
      homeTeamWins: count('win'),
      draws: count('draw'),
      awayTeamWins: count('loss'),
      items: played.slice(0, limit).map((item) => toMatchDto(item)),
    };
  }

  /** Сыгранные матчи команды до даты выбранного матча, чтобы не учитывать «будущее». */
  private async lastMatches(teamId: number, before: Match, limit: number): Promise<FormMatchDto[]> {
    const items = await this.matches
      .baseQuery()
      .where("m.status = 'finished' AND m.matchDate < :date", { date: before.matchDate })
      .andWhere('(m.homeTeamId = :teamId OR m.awayTeamId = :teamId)', { teamId })
      .orderBy('m.matchDate', 'DESC')
      .addOrderBy('m.id', 'DESC')
      .take(limit)
      .getMany();
    return items.map((item) => toFormMatch(item, teamId));
  }
}

export function toFormMatch(match: Match, teamId: number): FormMatchDto {
  const isHome = match.homeTeamId === teamId;
  const goalsFor = (isHome ? match.homeScore : match.awayScore)!;
  const goalsAgainst = (isHome ? match.awayScore : match.homeScore)!;
  return {
    matchId: match.id,
    matchDate: match.matchDate,
    competition: match.competitionSeason.competition.name,
    opponent: toTeamDto(isHome ? match.awayTeam : match.homeTeam),
    isHome,
    goalsFor,
    goalsAgainst,
    goalsForHt: isHome ? match.homeScoreHt : match.awayScoreHt,
    goalsAgainstHt: isHome ? match.awayScoreHt : match.homeScoreHt,
    outcome: goalsFor > goalsAgainst ? 'win' : goalsFor < goalsAgainst ? 'loss' : 'draw',
    isAwarded: match.isAwarded,
  };
}

function toSample(items: FormMatchDto[]): SampleDto {
  return {
    matches: items.length,
    dateFrom: items.at(-1)?.matchDate ?? null,
    dateTo: items[0]?.matchDate ?? null,
    matchesWithHalfTime: items.filter((item) => item.goalsForHt !== null).length,
  };
}

export function comparePeriod(home: FormMatchDto[], away: FormMatchDto[]): MetricDto[] {
  const metrics: Record<string, (items: FormMatchDto[]) => number | null> = {
    wins: (items) => sum(items, (item) => Number(item.outcome === 'win')),
    goalsFor: (items) => sum(items, (item) => item.goalsFor),
    goalsAgainst: (items) => sum(items, (item) => item.goalsAgainst),
    goalsForAvg: (items) => average(items, (item) => item.goalsFor),
    goalsAgainstAvg: (items) => average(items, (item) => item.goalsAgainst),
    cleanSheets: (items) => sum(items, (item) => Number(item.goalsAgainst === 0)),
    firstHalfGoalsFor: (items) => sum(withHalfTime(items), (item) => item.goalsForHt!),
    secondHalfGoalsFor: (items) => sum(withHalfTime(items), (item) => item.goalsFor - item.goalsForHt!),
  };
  return Object.entries(metrics).map(([key, calculate]) => ({ key, home: calculate(home), away: calculate(away) }));
}

function withHalfTime(items: FormMatchDto[]): FormMatchDto[] {
  return items.filter((item) => item.goalsForHt !== null);
}

/** Пустая выборка даёт null («Нет данных»), а не ноль. */
function sum(items: FormMatchDto[], pick: (item: FormMatchDto) => number): number | null {
  return items.length ? items.reduce((total, item) => total + pick(item), 0) : null;
}

function average(items: FormMatchDto[], pick: (item: FormMatchDto) => number): number | null {
  const total = sum(items, pick);
  return total === null ? null : Math.round((total / items.length) * 100) / 100;
}

function subtract(total: number | null, part: number | null): number | null {
  return total === null || part === null ? null : total - part;
}
