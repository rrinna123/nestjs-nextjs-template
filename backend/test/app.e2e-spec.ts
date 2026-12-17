import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import argon2 from 'argon2';
import request from 'supertest';
import { createTestApp, type TestApp } from './test-app.js';

const API = '/api/v1';
const PASSWORD = 'correct-horse-1';
const csrf = { 'X-Requested-With': 'football-stats', Origin: 'http://localhost:3000' };

let ctx: TestApp;
let snapshotDir: string;
const http = () => request(ctx.app.getHttpServer());
const cookieOf = (response: request.Response) => (response.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
const login = (email: string, password = PASSWORD, rememberMe = false) =>
  http().post(`${API}/auth/login`).send({ email, password, rememberMe });
const bearer = (response: request.Response) => ({ Authorization: `Bearer ${response.body.accessToken}` });
const refresh = (cookie: string) => http().post(`${API}/auth/refresh`).set(csrf).set('Cookie', cookie);

async function registerActive(email: string): Promise<void> {
  await http().post(`${API}/auth/register`).send({ displayName: 'Тест', email, password: PASSWORD, acceptTerms: true }).expect(201);
  await http().post(`${API}/auth/email/verify`).send({ token: await ctx.readMailToken('verify-email') }).expect(200);
}

beforeAll(async () => {
  snapshotDir = await mkdtemp(join(tmpdir(), 'football-data-'));
  await mkdir(join(snapshotDir, 'ukraine'));
  await mkdir(join(snapshotDir, 'netherlands'));
  for (const file of ['ukraine/2023-24_ua1', 'ukraine/2024-25_ua1', 'netherlands/2025-26_nl1', 'netherlands/2026-27_nl1']) {
    await writeFile(join(snapshotDir, `${file}.txt`), await readFile(`data/openfootball-europe/${file}.txt`));
  }
  ctx = await createTestApp({ OPENFOOTBALL_SNAPSHOT_DIR: snapshotDir });
  await ctx.db.query(
    `INSERT INTO users (email, display_name, password_hash, role, status) VALUES ('admin@test.co', 'Админ', $1, 'admin', 'active')`,
    [await argon2.hash(PASSWORD)],
  );
}, 60_000);

afterAll(() => ctx.close());

describe('регистрация и вход', () => {
  it('проходит путь регистрация → подтверждение → вход', async () => {
    const body = { displayName: ' Катя ', email: ' Katya@Test.co ', password: PASSWORD, acceptTerms: true };
    await http().post(`${API}/auth/register`).send(body).expect(201);
    const early = await login('katya@test.co').expect(403);
    expect(early.body.code).toBe('EMAIL_NOT_VERIFIED');

    const token = await ctx.readMailToken('verify-email');
    await http().post(`${API}/auth/password/reset`).send({ token, password: PASSWORD }).expect(400);
    await http().post(`${API}/auth/email/verify`).send({ token }).expect(200);
    await http().post(`${API}/auth/email/verify`).send({ token }).expect(400);

    const response = await login('KATYA@test.co').expect(200);
    expect(response.body.user).toMatchObject({ email: 'katya@test.co', displayName: 'Катя', role: 'user' });
    expect(JSON.stringify(response.body)).not.toMatch(/hash|refresh/i);
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0];
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).not.toMatch(/Expires/);
    const stored = await ctx.db.query('SELECT token_hash FROM refresh_sessions');
    expect(JSON.stringify(stored)).not.toContain(cookieOf(response).split('=')[1]);

    const duplicate = await http().post(`${API}/auth/register`).send(body).expect(409);
    expect(duplicate.body).toMatchObject({ code: 'EMAIL_TAKEN', fields: [{ field: 'email' }] });
  });

  it('не даёт выбрать роль и проверяет поля', async () => {
    const response = await http()
      .post(`${API}/auth/register`)
      .send({ displayName: 'Х', email: 'bad', password: 'short', acceptTerms: false, role: 'admin' })
      .expect(400);
    expect(response.body.fields.map((item: { field: string }) => item.field).sort()).toEqual(
      ['acceptTerms', 'displayName', 'email', 'password', 'role'],
    );
  });

  it('одинаково отвечает на неверный email и неверный пароль', async () => {
    const wrongEmail = await login('nobody@test.co').expect(401);
    const wrongPassword = await login('admin@test.co', 'wrong-password-1').expect(401);
    expect(wrongEmail.body.message).toBe(wrongPassword.body.message);
  });
});

describe('сессии', () => {
  it('ротирует refresh-токен и закрывает цепочку при повторе старого', async () => {
    const first = await login('admin@test.co', PASSWORD, true).expect(200);
    expect((first.headers['set-cookie'] as unknown as string[])[0]).toMatch(/Expires/);
    const second = await refresh(cookieOf(first)).expect(200);
    expect(cookieOf(second)).not.toBe(cookieOf(first));
    await http().get(`${API}/auth/me`).set(bearer(second)).expect(200);

    await refresh(cookieOf(first)).expect(401);
    await refresh(cookieOf(second)).expect(401);
    await http().get(`${API}/auth/me`).set(bearer(second)).expect(401);
    const audit = await ctx.db.query(`SELECT 1 FROM audit_log WHERE action = 'auth.refresh_token_reused'`);
    expect(audit).toHaveLength(1);
  });

  it('из двух одновременных обновлений выполняет только одно', async () => {
    const cookie = cookieOf(await login('admin@test.co'));
    const statuses = (await Promise.all([refresh(cookie), refresh(cookie)])).map((item) => item.status);
    expect(statuses.sort()).toEqual([200, 401]);
  });

  it('отклоняет запросы без CSRF-заголовка и с чужого сайта', async () => {
    const cookie = cookieOf(await login('admin@test.co'));
    await http().post(`${API}/auth/refresh`).set('Cookie', cookie).expect(403);
    await http().post(`${API}/auth/refresh`).set({ ...csrf, Origin: 'https://evil.example' }).set('Cookie', cookie).expect(403);
    await refresh(cookie).expect(200);
  });

  it('не принимает refresh-токен вместо access и подделанный JWT', async () => {
    const session = await login('admin@test.co');
    await http().get(`${API}/auth/me`).set('Authorization', `Bearer ${cookieOf(session).split('=')[1]}`).expect(401);
    await http().get(`${API}/auth/me`).set('Authorization', `Bearer ${session.body.accessToken}x`).expect(401);
    await http().get(`${API}/auth/me`).expect(401);
  });

  it('завершает выбранную, текущую и все сессии', async () => {
    await registerActive('sessions@test.co');
    const [a, b] = [await login('sessions@test.co'), await login('sessions@test.co')];
    const list = await http().get(`${API}/auth/sessions`).set(bearer(a)).expect(200);
    expect(list.body).toHaveLength(2);
    const other = list.body.find((item: { isCurrent: boolean }) => !item.isCurrent);

    const admin = await login('admin@test.co');
    await http().delete(`${API}/auth/sessions/${other.id}`).set(bearer(admin)).expect(404);
    await http().delete(`${API}/auth/sessions/${other.id}`).set(bearer(a)).expect(204);
    await http().get(`${API}/auth/me`).set(bearer(b)).expect(401);

    const c = await login('sessions@test.co');
    await http().post(`${API}/auth/logout`).set(csrf).set('Cookie', cookieOf(c)).expect(204);
    await http().get(`${API}/auth/me`).set(bearer(c)).expect(401);
    await http().post(`${API}/auth/logout-all`).set(bearer(a)).expect(204);
    await refresh(cookieOf(a)).expect(401);
  });
});

describe('пароль', () => {
  it('сбрасывается по письму, завершает сессии и не раскрывает аккаунты', async () => {
    await registerActive('reset@test.co');
    const before = await login('reset@test.co');
    const known = await http().post(`${API}/auth/password/forgot`).send({ email: 'reset@test.co' }).expect(200);
    const token = await ctx.readMailToken('reset-password');
    const unknown = await http().post(`${API}/auth/password/forgot`).send({ email: 'ghost@test.co' }).expect(200);
    expect(unknown.body).toEqual(known.body);
    expect(await ctx.countMails()).toBe(0);

    await http().post(`${API}/auth/password/reset`).send({ token, password: 'new-password-2' }).expect(200);
    await http().post(`${API}/auth/password/reset`).send({ token, password: 'new-password-3' }).expect(400);
    await refresh(cookieOf(before)).expect(401);
    await login('reset@test.co').expect(401);
    await login('reset@test.co', 'new-password-2').expect(200);
  });

  it('не принимает просроченную ссылку', async () => {
    await http().post(`${API}/auth/password/forgot`).send({ email: 'reset@test.co' }).expect(200);
    const token = await ctx.readMailToken('reset-password');
    await ctx.db.query(`UPDATE one_time_tokens SET expires_at = now() - interval '1 second' WHERE used_at IS NULL`);
    await http().post(`${API}/auth/password/reset`).send({ token, password: 'new-password-4' }).expect(400);
  });

  it('меняется вошедшим пользователем, текущая сессия остаётся', async () => {
    const [current, other] = [await login('reset@test.co', 'new-password-2'), await login('reset@test.co', 'new-password-2')];
    const change = (currentPassword: string) =>
      http().post(`${API}/auth/password/change`).set(bearer(current)).send({ currentPassword, newPassword: 'changed-pass-5' });
    await change('wrong').expect(400);
    await change('new-password-2').expect(200);
    await http().get(`${API}/auth/me`).set(bearer(current)).expect(200);
    await http().get(`${API}/auth/me`).set(bearer(other)).expect(401);
  });
});

describe('роли и приглашения', () => {
  it('пускает к импорту и пользователям только администратора', async () => {
    const user = bearer(await login('sessions@test.co'));
    for (const path of ['imports', 'imports/1/errors', 'users']) {
      await http().get(`${API}/${path}`).expect(401);
      await http().get(`${API}/${path}`).set(user).expect(403);
    }
    await http().post(`${API}/imports`).set(user).send({}).expect(403);
    await http().get(`${API}/matches`).expect(401);
  });

  it('создаёт аккаунт по приглашению и мгновенно блокирует его', async () => {
    const admin = bearer(await login('admin@test.co'));
    const invite = () => http().post(`${API}/users/invitations`).set(admin).send({ email: 'guest@test.co' }).expect(201);
    await invite();
    const oldToken = await ctx.readMailToken('invite');
    const { id } = (await invite()).body;
    const token = await ctx.readMailToken('invite');
    const accept = (value: string) =>
      http().post(`${API}/auth/invitations/accept`).send({ token: value, displayName: 'Гость', password: PASSWORD });
    await accept(oldToken).expect(400);
    await accept(token).expect(200);
    const guest = await login('guest@test.co').expect(200);

    await http().patch(`${API}/users/${id}`).set(admin).send({ status: 'blocked' }).expect(200);
    await http().get(`${API}/auth/me`).set(bearer(guest)).expect(401);
    expect((await login('guest@test.co').expect(403)).body.code).toBe('ACCOUNT_BLOCKED');

    const me = (await http().get(`${API}/auth/me`).set(admin)).body;
    await http().patch(`${API}/users/${me.id}`).set(admin).send({ role: 'user' }).expect(403);
  });
});

describe('импорт и футбольные данные', () => {
  let admin: Record<string, string>;
  const runImport = async (body: object = {}) => {
    const { id } = (await http().post(`${API}/imports`).set(admin).send(body).expect(202)).body;
    for (;;) {
      const job = (await http().get(`${API}/imports/${id}`).set(admin).expect(200)).body;
      if (!['pending', 'running'].includes(job.status)) return job;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  };

  beforeAll(async () => {
    admin = bearer(await login('admin@test.co'));
  });

  it('импортирует наборы и при повторе не создаёт дублей', async () => {
    expect(await runImport()).toMatchObject({ status: 'completed', totalCount: 1092, createdCount: 1092, errorCount: 0 });
    expect(await runImport()).toMatchObject({ status: 'completed', createdCount: 0, updatedCount: 0, skippedCount: 1092 });
    expect((await ctx.db.query('SELECT count(*)::int AS n FROM matches'))[0].n).toBe(1092);
  }, 60_000);

  it('не запускает два импорта сразу', async () => {
    const start = () => http().post(`${API}/imports`).set(admin).send({});
    const statuses = (await Promise.all([start(), start()])).map((item) => item.status).sort();
    expect(statuses).toEqual([202, 409]);
    await vi.waitFor(async () => {
      const [job] = (await http().get(`${API}/imports`).set(admin)).body.items;
      expect(job.status).toBe('completed');
    }, 20_000);
  }, 30_000);

  it('обновляет перенесённый матч и сохраняет ошибочные строки', async () => {
    const file = join(snapshotDir, 'ukraine/2024-25_ua1.txt');
    const original = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n');
    await writeFile(
      file,
      original
        .replace('Wed Dec 4\n    15:30  FK Oleksandriya', 'Thu Dec 5\n    15:30  FK Oleksandriya')
        .replace('NK Veres                v Karpaty Lviv             0-0', 'NK Veres                v Karpaty Lviv             ???'),
    );
    const job = await runImport({ datasets: ['ua1-2024-25'] });
    expect(job).toMatchObject({ status: 'completed_with_errors', createdCount: 0, updatedCount: 2, errorCount: 1 });
    const errors = (await http().get(`${API}/imports/${job.id}/errors`).set(admin).expect(200)).body;
    expect(errors.items[0]).toMatchObject({ lineNumber: 11, sourceFile: 'ukraine/2024-25_ua1.txt' });
    await writeFile(file, original);
    expect(await runImport({ datasets: ['ua1-2024-25'] })).toMatchObject({ updatedCount: 2, errorCount: 0 });
  }, 30_000);

  it('отдаёт соревнования, сезоны, таблицу и матчи с фильтрами', async () => {
    const get = async (path: string) => (await http().get(`${API}/${path}`).set(admin).expect(200)).body;
    const { items } = await get('competitions?search=УКРАИН');
    expect(items).toHaveLength(1);
    const seasons = await get(`competitions/${items[0].id}/seasons`);
    expect(seasons.items.map((item: { name: string }) => item.name)).toEqual(['2024/25', '2023/24']);

    const table = await get(`competitions/${items[0].id}/seasons/${seasons.items[0].id}/standings`);
    expect(table).toHaveLength(16);
    expect(table[0]).toMatchObject({ position: 1, team: { name: 'Dinamo Kiev' }, played: 30, points: 70 });

    const filter = `competitionId=${items[0].id}&seasonId=${seasons.items[0].id}`;
    expect((await get(`matches?${filter}&status=finished&limit=5&page=2`)).meta).toEqual({ page: 2, limit: 5, total: 240, totalPages: 48 });
    const day = await get(`matches?${filter}&dateFrom=2025-05-24&dateTo=2025-05-24&order=asc`);
    expect(day.items).toHaveLength(3);
    expect(day.items[0]).toMatchObject({ kickoffAt: '2025-05-24T10:00:00.000Z', homeScore: 0, matchday: 30 });

    await http().get(`${API}/matches?limit=1000`).set(admin).expect(400);
    await http().get(`${API}/matches?dateFrom=2025-02-30`).set(admin).expect(400);
    await http().get(`${API}/matches/999999`).set(admin).expect(404);
  });

  it('строит аналитику только по матчам до выбранного', async () => {
    const [row] = await ctx.db.query(
      `SELECT m.id FROM matches m JOIN teams h ON h.id = home_team_id JOIN teams a ON a.id = away_team_id
        WHERE h.name = 'Rukh Lviv' AND a.name = 'Shakhtar Donetsk' AND match_date = '2025-05-24'`,
    );
    const get = async (path: string) => (await http().get(`${API}/matches/${row.id}/${path}`).set(admin).expect(200)).body;
    const form = await get('form?limit=10');
    expect(form.home).toHaveLength(10);
    expect(form.home.concat(form.away).every((item: { matchDate: string }) => item.matchDate < '2025-05-24')).toBe(true);

    const h2h = await get('head-to-head?limit=2');
    expect(h2h.total).toBe(3);
    expect(h2h.homeTeamWins + h2h.draws + h2h.awayTeamWins).toBe(3);
    expect(h2h.items).toHaveLength(2);

    const stats = await get('stats');
    expect(stats.period.homeSample.matches).toBe(5);
    expect(stats.match.find((item: { key: string }) => item.key === 'corners')).toEqual({ key: 'corners', home: null, away: null });
  });
});

describe('документация', () => {
  it('описывает все маршруты в OpenAPI', async () => {
    const { paths } = (await http().get('/api/docs/openapi.json').expect(200)).body;
    expect(Object.keys(paths)).toEqual(
      expect.arrayContaining([`${API}/auth/login`, `${API}/imports/{id}/errors`, `${API}/matches/{id}/head-to-head`]),
    );
  });
});
