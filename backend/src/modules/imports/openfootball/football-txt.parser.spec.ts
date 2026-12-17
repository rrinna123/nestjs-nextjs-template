import { makeShortName, parseFootballTxt, toUtc } from './football-txt.parser.js';

const season = { startYear: 2024, endYear: 2025 };
const parse = (text: string) => parseFootballTxt(text, season);

describe('parseFootballTxt', () => {
  it('разбирает тур, даты, наследует время и год', () => {
    const { matches, problems } = parse(`= League 2024/25
# Teams 16

▪ Matchday 1
  Sat Aug 3 2024
    15:30  NK Veres                v Karpaty Lviv             0-0
           FK Obolon               v Kolos Kovalivka          2-1 (1-0)
  Sat Feb 22
    18:00  FC Twente '65           v SK Dnipro-1
`);
    expect(problems).toEqual([]);
    expect(matches).toMatchObject([
      { matchday: 1, date: '2024-08-03', time: '15:30', homeTeam: 'NK Veres', homeScore: 0, homeScoreHt: 0, status: 'finished' },
      { date: '2024-08-03', time: '15:30', homeScore: 2, awayScore: 1, homeScoreHt: 1, awayScoreHt: 0 },
      { date: '2025-02-22', homeTeam: "FC Twente '65", awayTeam: 'SK Dnipro-1', status: 'scheduled', homeScore: null },
    ]);
  });

  it('понимает технический результат и отмену', () => {
    const { matches } = parse(`▪ Matchday 1
  Sat Aug 3 2024
    14:45  A v B  0-3    [awarded]
           C v D  [cancelled]
`);
    expect(matches[0]).toMatchObject({ status: 'finished', isAwarded: true, awayScore: 3, homeScoreHt: null });
    expect(matches[1]).toMatchObject({ status: 'cancelled', homeScore: null });
  });

  it('сохраняет проблемные строки и продолжает разбор', () => {
    const { matches, problems } = parse(`▪ Matchday 1
  Sun Aug 3 2024
    15:00  A v B  1-0
  Sat Aug 3
    15:00  A v A  1-0
    16:00  C v D  1-0 (2-0)
    17:00  E v F  abc
    18:00  G v H  1-0 (0-0)
`);
    expect(matches).toHaveLength(1);
    expect(problems.map((item) => item.lineNumber)).toEqual([2, 3, 5, 6, 7]);
  });
});

describe('toUtc', () => {
  it('учитывает летнее и зимнее время', () => {
    expect(toUtc('2024-08-03', '15:30', 'Europe/Kyiv').toISOString()).toBe('2024-08-03T12:30:00.000Z');
    expect(toUtc('2024-12-04', '15:30', 'Europe/Kyiv').toISOString()).toBe('2024-12-04T13:30:00.000Z');
  });
});

describe('makeShortName', () => {
  it.each([['FC LNZ Cherkasy', 'CHE'], ['Shakhtar Donetsk', 'SHA'], ['AZ', 'AZ'], ["FC Twente '65", 'TWE']])(
    '%s → %s',
    (name, short) => expect(makeShortName(name)).toBe(short),
  );
});
