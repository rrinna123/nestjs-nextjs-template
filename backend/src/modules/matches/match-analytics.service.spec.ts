import type { FormMatchDto } from './dto/match-analytics.dto.js';
import { comparePeriod, toFormMatch } from './match-analytics.service.js';
import type { Match } from './match.entities.js';

const team = (id: number) => ({ id, name: `T${id}`, shortName: null, logoUrl: null });
const match = (home: number, away: number, score: [number, number], ht: [number, number] | null): Match =>
  ({
    homeTeamId: home, awayTeamId: away, homeTeam: team(home), awayTeam: team(away),
    homeScore: score[0], awayScore: score[1], homeScoreHt: ht?.[0] ?? null, awayScoreHt: ht?.[1] ?? null,
    competitionSeason: { competition: { name: 'L' } },
  }) as unknown as Match;

const metric = (home: FormMatchDto[], key: string) => comparePeriod(home, []).find((item) => item.key === key);

describe('аналитика матча', () => {
  it('считает результат с точки зрения выбранной команды', () => {
    expect(toFormMatch(match(1, 2, [0, 2], [0, 1]), 2)).toMatchObject({ outcome: 'win', isHome: false, goalsFor: 2, goalsForHt: 1 });
    expect(toFormMatch(match(1, 2, [0, 2], null), 1)).toMatchObject({ outcome: 'loss', goalsForHt: null });
  });

  it('отличает ноль от отсутствия данных', () => {
    const form = [toFormMatch(match(1, 2, [0, 2], null), 1), toFormMatch(match(3, 1, [1, 1], [0, 1]), 1)];
    expect(metric(form, 'goalsFor')).toEqual({ key: 'goalsFor', home: 1, away: null });
    expect(metric(form, 'goalsForAvg')?.home).toBe(0.5);
    expect(metric(form, 'cleanSheets')?.home).toBe(0);
    expect(metric(form, 'firstHalfGoalsFor')?.home).toBe(1);
    expect(metric(form.slice(0, 1), 'firstHalfGoalsFor')?.home).toBeNull();
  });
});
