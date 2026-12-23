import argon2 from 'argon2';
import request from 'supertest';
import { createTestApp, type TestApp } from './test-app.js';

const API = '/api/v1';
let ctx: TestApp;
let auth: Record<string, string>;
const get = async (path: string) => (await request(ctx.app.getHttpServer()).get(`${API}/${path}`).set(auth).expect(200)).body;

beforeAll(async () => {
  ctx = await createTestApp({ OPENFOOTBALL_SNAPSHOT_DIR: 'data/openfootball-europe' });
  await ctx.db.query(`INSERT INTO users (email, password_hash, role, status) VALUES ('admin@test.co', $1, 'admin', 'active')`, [
    await argon2.hash('correct-horse-1'),
  ]);
  const login = await request(ctx.app.getHttpServer()).post(`${API}/auth/login`).send({ email: 'admin@test.co', password: 'correct-horse-1' });
  auth = { Authorization: `Bearer ${login.body.accessToken}` };
  const { body } = await request(ctx.app.getHttpServer()).post(`${API}/imports`).set(auth).send({}).expect(202);
  await vi.waitFor(async () => expect((await get(`imports/${body.id}`)).status).toBe('completed'), { timeout: 30_000, interval: 200 });
}, 60_000);
afterAll(() => ctx.close());

describe('команды', () => {
  it('ищет и фильтрует команды', async () => {
    const all = await get('teams?limit=100');
    expect(all.meta.total).toBe(new Set(all.items.map((t: { id: number }) => t.id)).size);
    const { items } = await get('teams?search=dinamo');
    expect(items[0]).toMatchObject({ name: 'Dinamo Kiev', country: 'Украина', competitions: [{ name: 'Премьер-лига Украины' }] });
    const [{ id }] = (await get('competitions?search=Эредивизи')).items;
    const dutch = await get(`teams?competitionId=${id}&limit=100`);
    expect(dutch.items.every((t: { country: string }) => t.country === 'Нидерланды')).toBe(true);
    await request(ctx.app.getHttpServer()).get(`${API}/teams`).expect(401);
  });

  it('показывает карточку команды', async () => {
    const [{ id }] = (await get('teams?search=dinamo')).items;
    const team = await get(`teams/${id}`);
    expect(team.overall.played).toBe(60);
    expect(team.home.played + team.away.played).toBe(60);
    expect(team.overall.won + team.overall.drawn + team.overall.lost).toBe(60);
    expect(team.seasons[0]).toMatchObject({ season: { name: '2024/25' }, position: 1, points: 70, teamsCount: 16 });
    expect(team.recent).toHaveLength(10);
    expect(team.recent[0].matchDate >= team.recent[9].matchDate).toBe(true);
    expect(team.upcoming).toEqual([]);
    await request(ctx.app.getHttpServer()).get(`${API}/teams/999999`).set(auth).expect(404);
  });
});

describe('статистика', () => {
  it('считает итоги по всей базе и по лиге', async () => {
    const all = await get('statistics');
    expect(all.totals.matches).toBe(847);
    expect(all.totals.homeWinShare + all.totals.drawShare + all.totals.awayWinShare).toBeCloseTo(1, 2);
    expect(all.byMonth.reduce((sum: number, m: { matches: number }) => sum + m.matches, 0)).toBe(847);
    expect(all.scores.length).toBeGreaterThan(0);
    expect(all.bestAttack).toHaveLength(5);
    expect(all.bestAttack[0].perMatch).toBeGreaterThanOrEqual(all.bestAttack[4].perMatch);
    expect(all.bestDefence[0].perMatch).toBeLessThanOrEqual(all.bestDefence[4].perMatch);
    const top = all.highestScoring[0];
    expect(top.homeScore + top.awayScore).toBeGreaterThanOrEqual(all.highestScoring[4].homeScore + all.highestScoring[4].awayScore);

    const [ua] = (await get('competitions?search=Украин')).items;
    const [season] = (await get(`competitions/${ua.id}/seasons`)).items;
    const league = await get(`statistics?competitionId=${ua.id}&seasonId=${season.id}`);
    expect(league.totals.matches).toBe(240);
    expect(league.totals.dateFrom >= '2024-08-01').toBe(true);
    const empty = await get(`statistics?competitionId=${ua.id}&seasonId=999999`);
    expect(empty.totals).toMatchObject({ matches: 0, goals: 0, goalsPerMatch: null });
  });
});
