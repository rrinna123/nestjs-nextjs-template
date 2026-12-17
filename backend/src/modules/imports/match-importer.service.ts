import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager, type EntityTarget, type FindOptionsWhere, type ObjectLiteral } from 'typeorm';
import { Competition, CompetitionSeason, Country, Season } from '@modules/competitions/competition.entities.js';
import { Match, Team } from '@modules/matches/match.entities.js';
import type { Dataset } from './openfootball/datasets.js';
import { makeShortName, type ParsedMatch, type ParseProblem, toUtc } from './openfootball/football-txt.parser.js';

export interface ImportCounters {
  created: number;
  updated: number;
  skipped: number;
  problems: ParseProblem[];
}

type MatchValues = Pick<
  Match,
  | 'competitionSeasonId' | 'homeTeamId' | 'awayTeamId' | 'sourceId' | 'sourceMatchId' | 'matchDate'
  | 'kickoffAt' | 'matchday' | 'status' | 'isAwarded' | 'homeScore' | 'awayScore' | 'homeScoreHt' | 'awayScoreHt'
>;

/** Записывает разобранные матчи в базу. Повторный запуск не создаёт дублей. */
@Injectable()
export class MatchImporterService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /** Весь набор — одна транзакция: при сбое в базе не останется половины сезона. */
  import(dataset: Dataset, sourceId: number, matches: ParsedMatch[]): Promise<ImportCounters> {
    return this.dataSource.transaction(async (manager) => {
      const counters: ImportCounters = { created: 0, updated: 0, skipped: 0, problems: [] };
      const { countryId, competitionSeasonId } = await this.ensureCatalog(manager, dataset, matches);
      const teamIds = await this.ensureTeams(manager, countryId, matches);
      const existing = new Map(
        (await manager.findBy(Match, { sourceId, competitionSeasonId })).map((item) => [item.sourceMatchId, item]),
      );
      const seen = new Set<string>();

      for (const item of matches) {
        const sourceMatchId = buildSourceMatchId(dataset, item);
        if (seen.has(sourceMatchId)) {
          counters.problems.push({ ...pickLine(item), message: 'Матч повторяется в файле' });
          continue;
        }
        seen.add(sourceMatchId);
        const values: MatchValues = {
          competitionSeasonId,
          sourceId,
          sourceMatchId,
          homeTeamId: teamIds.get(item.homeTeam)!,
          awayTeamId: teamIds.get(item.awayTeam)!,
          matchDate: item.date,
          kickoffAt: item.time ? toUtc(item.date, item.time, dataset.timeZone) : null,
          matchday: item.matchday,
          status: item.status,
          isAwarded: item.isAwarded,
          homeScore: item.homeScore,
          awayScore: item.awayScore,
          homeScoreHt: item.homeScoreHt,
          awayScoreHt: item.awayScoreHt,
        };
        const current = existing.get(sourceMatchId);
        if (current && (current.manuallyEdited || !hasChanges(current, values))) {
          counters.skipped += 1;
          continue;
        }
        try {
          // Вложенная транзакция = SAVEPOINT: ошибка одной записи не отменяет остальные.
          await manager.transaction(async (nested) => {
            if (current) await nested.update(Match, current.id, values);
            else await nested.insert(Match, values);
          });
          counters[current ? 'updated' : 'created'] += 1;
        } catch {
          counters.problems.push({ ...pickLine(item), message: 'База данных отклонила запись' });
        }
      }
      return counters;
    });
  }

  private async ensureCatalog(manager: EntityManager, dataset: Dataset, matches: ParsedMatch[]) {
    const country = await findOrCreate(manager, Country, { code: dataset.country.code }, dataset.country);
    const competition = await findOrCreate(manager, Competition, { code: dataset.competition.code }, {
      ...dataset.competition, countryId: country.id, type: 'league',
    });
    const season = await findOrCreate(manager, Season, { name: dataset.season.name }, dataset.season);
    const dates = matches.map((item) => item.date).sort();
    const period = { startDate: dates[0] ?? null, endDate: dates.at(-1) ?? null };
    const key = { competitionId: competition.id, seasonId: season.id };
    const competitionSeason = await findOrCreate(manager, CompetitionSeason, key, { ...key, ...period });
    if (competitionSeason.startDate !== period.startDate || competitionSeason.endDate !== period.endDate) {
      await manager.update(CompetitionSeason, competitionSeason.id, period);
    }
    return { countryId: country.id, competitionSeasonId: competitionSeason.id };
  }

  private async ensureTeams(manager: EntityManager, countryId: number, matches: ParsedMatch[]) {
    const names = new Set(matches.flatMap((item) => [item.homeTeam, item.awayTeam]));
    const ids = new Map<string, number>();
    for (const name of names) {
      const team = await findOrCreate(manager, Team, { countryId, name }, { countryId, name, shortName: makeShortName(name) });
      ids.set(name, team.id);
    }
    return ids;
  }
}

/**
 * У openfootball нет своих ID. Дата в ключ не входит специально: при переносе матча
 * она меняется, и вместо обновления появился бы дубль.
 */
export function buildSourceMatchId(dataset: Dataset, match: ParsedMatch): string {
  return [dataset.key, match.matchday ?? '-', match.homeTeam, match.awayTeam].join('|');
}

async function findOrCreate<T extends ObjectLiteral & { id: number }>(
  manager: EntityManager, entity: EntityTarget<T>, where: FindOptionsWhere<T>, values: Partial<T>,
): Promise<T> {
  const found = await manager.findOneBy(entity, where);
  if (found) return found;
  return manager.save(entity, manager.create(entity, values as never) as T);
}

function hasChanges(current: Match, next: MatchValues): boolean {
  return (Object.keys(next) as (keyof MatchValues)[]).some((key) => {
    const [a, b] = [current[key], next[key]];
    return a instanceof Date && b instanceof Date ? a.getTime() !== b.getTime() : a !== b;
  });
}

function pickLine({ lineNumber, rawRecord }: ParsedMatch) {
  return { lineNumber, rawRecord };
}
