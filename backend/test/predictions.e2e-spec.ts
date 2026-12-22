import argon2 from 'argon2';
import request from 'supertest';
import { ML_TOKEN, startMlService } from './ml-service.js';
import { createTestApp, type TestApp } from './test-app.js';

const API = '/api/v1';
const PASSWORD = 'correct-horse-1';
let ctx: TestApp;
let ml: { url: string; stop: () => void };
let admin: Record<string, string>;
let user: Record<string, string>;

const http = () => request(ctx.app.getHttpServer());
const login = async (email: string) => {
  const { body } = await http().post(`${API}/auth/login`).send({ email, password: PASSWORD }).expect(200);
  return { Authorization: `Bearer ${body.accessToken}` };
};
async function waitFor<T extends { status: string }>(path: string): Promise<T> {
  for (;;) {
    const { body } = await http().get(`${API}/${path}`).set(admin).expect(200);
    if (!['pending', 'running', 'training'].includes(body.status)) return body;
    await new Promise((done) => setTimeout(done, 100));
  }
}
const upcomingQuery = `SELECT m.id FROM matches m WHERE status = 'scheduled' AND coalesce(kickoff_at, match_date::timestamptz) > now() ORDER BY match_date, id`;

beforeAll(async () => {
  ml = await startMlService();
  ctx = await createTestApp({ ML_SERVICE_URL: ml.url, ML_SERVICE_TOKEN: ML_TOKEN, OPENFOOTBALL_SNAPSHOT_DIR: 'data/openfootball-europe' });
  const hash = await argon2.hash(PASSWORD);
  await ctx.db.query(
    `INSERT INTO users (email, password_hash, role, status) VALUES ('admin@test.co', $1, 'admin', 'active'), ('user@test.co', $1, 'user', 'active')`,
    [hash],
  );
  [admin, user] = [await login('admin@test.co'), await login('user@test.co')];
  const { body } = await http().post(`${API}/imports`).set(admin).send({}).expect(202);
  expect(await waitFor(`imports/${body.id}`)).toMatchObject({ status: 'completed' });
}, 60_000);

afterAll(async () => {
  ml.stop();
  await ctx.close();
});

describe('модели и прогнозы', () => {
  it('закрывает управление моделью от обычного пользователя', async () => {
    for (const path of ['admin/models', 'admin/models/catalog', 'admin/predictions', 'admin/predictions/runs', 'admin/predictions/dataset']) {
      await http().get(`${API}/${path}`).set(user).expect(403);
    }
    await http().post(`${API}/admin/predictions/generate`).set(user).send({}).expect(403);
    await http().get(`${API}/matches/1/prediction`).expect(401);
  });

  it('без активной модели расчёт не запускается', async () => {
    const { body } = await http().post(`${API}/admin/predictions/generate`).set(admin).send({}).expect(409);
    expect(body.code).toBe('NO_ACTIVE_MODEL');
  });

  it('показывает доступные данные и каталог моделей', async () => {
    const dataset = (await http().get(`${API}/admin/predictions/dataset`).set(admin).expect(200)).body;
    expect(dataset).toMatchObject({ finished: 848, usable: 847, excludedAwarded: 1, withShots: 0, withCorners: 0 });
    const catalog = (await http().get(`${API}/admin/models/catalog`).set(admin).expect(200)).body;
    expect(catalog.available).toBe(true);
    expect(catalog.models.map((m: { code: string }) => m.code)).toEqual(['poisson', 'dixon_coles']);
  });

  it('обучает версию, проверяет точность и делает первую активной', async () => {
    const { body } = await http().post(`${API}/admin/models`).set(admin).send({ modelCode: 'dixon_coles' }).expect(202);
    expect(body.status).toBe('training');
    const version = await waitFor<{ status: string; isActive: boolean; report: Record<string, any>; trainingMatches: number }>(`admin/models/${body.id}`);
    expect(version).toMatchObject({ status: 'ready', isActive: true, trainingMatches: 847 });
    expect(version.report.metrics.brier).toBeLessThan(version.report.baseline.brier);
    expect(version.report.metrics.logLoss).toBeLessThan(version.report.baseline.logLoss);
    expect(Object.keys(version.report.calibration).sort()).toEqual(['away', 'draw', 'home']);
  }, 60_000);

  it('отклоняет неизвестную модель и сохраняет ошибку неверных параметров', async () => {
    await http().post(`${API}/admin/models`).set(admin).send({ modelCode: 'magic' }).expect(400);
    await http().post(`${API}/admin/models`).set(admin).send({ modelCode: 'poisson', params: { windowDays: 'x' } }).expect(400);
    const { body } = await http().post(`${API}/admin/models`).set(admin).send({ modelCode: 'poisson', params: { halfLifeDays: 30 } }).expect(202);
    const failed = await waitFor<{ status: string; errorMessage: string }>(`admin/models/${body.id}`);
    expect(failed.status).toBe('failed');
    expect(failed.errorMessage).toContain('halfLifeDays');
    await http().patch(`${API}/admin/models/${body.id}/activate`).set(admin).expect(409);
  });

  it('рассчитывает прогнозы на все предстоящие матчи', async () => {
    const upcoming: { id: number }[] = await ctx.db.query(upcomingQuery);
    expect(upcoming.length).toBeGreaterThan(0);
    const { body } = await http().post(`${API}/admin/predictions/generate`).set(admin).send({}).expect(202);
    const run = await waitFor<Record<string, number | string>>(`admin/predictions/runs/${body.id}`);
    expect(run).toMatchObject({ status: 'completed', createdCount: upcoming.length, errorCount: 0 });

    const [{ id }] = upcoming;
    const prediction = (await http().get(`${API}/matches/${id}/prediction`).set(user).expect(200)).body;
    const { outcome, totals, topScores, model, trainingData } = prediction;
    expect(outcome.home + outcome.draw + outcome.away).toBeCloseTo(1, 4);
    expect(totals.map((t: { line: number }) => t.line)).toEqual([1.5, 2.5, 3.5, 4.5]);
    expect(totals[0].over).toBeGreaterThan(totals[3].over);
    expect(topScores).toHaveLength(3);
    expect(model).toMatchObject({ code: 'dixon_coles', name: 'Диксон — Коулз', version: 1 });
    expect(prediction.madeBeforeKickoff).toBe(true);
    expect(prediction.features.home.form10_matches).toBe(10);
    const [{ match_date: date }] = await ctx.db.query(`SELECT to_char(match_date, 'YYYY-MM-DD') AS match_date FROM matches WHERE id = $1`, [id]);
    expect(trainingData.dateTo < date).toBe(true);
  }, 60_000);

  it('не строит прогноз на сыгранный матч и хранит старые прогнозы при пересчёте', async () => {
    const [{ id: upcoming }] = await ctx.db.query(upcomingQuery);
    const [{ id: finished }] = await ctx.db.query(`SELECT id FROM matches WHERE status = 'finished' LIMIT 1`);
    const missing = await http().get(`${API}/matches/${finished}/prediction`).set(admin).expect(404);
    expect(missing.body.code).toBe('PREDICTION_NOT_FOUND');

    const { body } = await http().post(`${API}/admin/predictions/generate`).set(admin).send({ matchIds: [upcoming, finished] }).expect(202);
    const run = await waitFor<{ status: string; createdCount: number; skippedCount: number; errors: { matchId: number }[] }>(
      `admin/predictions/runs/${body.id}`,
    );
    expect(run).toMatchObject({ status: 'completed_with_errors', createdCount: 1, skippedCount: 1 });
    expect(run.errors[0].matchId).toBe(finished);

    const history = (await http().get(`${API}/admin/predictions?matchId=${upcoming}`).set(admin).expect(200)).body;
    expect(history.meta.total).toBe(2);
    expect(history.items.map((item: { isCurrent: boolean }) => item.isCurrent)).toEqual([true, false]);
    expect(history.items[0].match.id).toBe(upcoming);
  }, 60_000);

  it('переключает активную версию', async () => {
    const { body } = await http().post(`${API}/admin/models`).set(admin).send({ modelCode: 'poisson' }).expect(202);
    expect((await waitFor<{ status: string; isActive: boolean }>(`admin/models/${body.id}`)).isActive).toBe(false);
    await http().patch(`${API}/admin/models/${body.id}/activate`).set(admin).expect(200);
    const { items } = (await http().get(`${API}/admin/models`).set(admin).expect(200)).body;
    expect(items.filter((item: { isActive: boolean }) => item.isActive).map((item: { id: number }) => item.id)).toEqual([body.id]);
  }, 60_000);

  it('сообщает о недоступном Python-сервисе', async () => {
    ml.stop();
    await new Promise((done) => setTimeout(done, 300));
    const catalog = (await http().get(`${API}/admin/models/catalog`).set(admin).expect(200)).body;
    expect(catalog).toMatchObject({ available: false });
    const failed = await http().post(`${API}/admin/models`).set(admin).send({ modelCode: 'poisson' }).expect(503);
    expect(failed.body.code).toBe('ML_UNAVAILABLE');
    const { body } = await http().post(`${API}/admin/predictions/generate`).set(admin).send({}).expect(202);
    const run = await waitFor<{ status: string; errors: { message: string }[] }>(`admin/predictions/runs/${body.id}`);
    expect(run.status).toBe('failed');
    expect(run.errors[0].message).toContain('недоступен');
  }, 30_000);
});
