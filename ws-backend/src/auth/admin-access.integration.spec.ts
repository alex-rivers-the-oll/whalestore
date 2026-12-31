// The real AppModule (every module, real DI, real argon2, real PostgreSQL) — proves the guards are wired in production code, not only in the unit setup.
// Run with `npm run test:integration` (serial: the suites share one database and truncate it). Needs an isolated database: INTEGRATION_DB_URL=postgresql://user@localhost:5432/<name containing "test"> (schema via `prisma db push`). Skipped otherwise.
import './test-env';
const DB = process.env.INTEGRATION_DB_URL || '';
if (DB) {
  process.env.DATABASE_URL = DB;
  // nothing may leave the machine: no Telegram credentials (set, so a .env file cannot override them)
  process.env.TELEGRAM_BOT_TOKEN = '';
  process.env.TELEGRAM_CHAT_ID = '';
  process.env.TELEGRAM_WEBHOOK_URL = '';
}
import * as request from 'supertest';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as cookieParser from 'cookie-parser';
import { AppModule } from 'src/app.module';
import { AdminService } from 'src/admin/admin.service';
import { PrismaService } from 'src/prisma.service';

const d = DB && /test/i.test(new URL(DB).pathname) ? describe : describe.skip;

d('AppModule on a real database: site user vs administrator', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let variantId: string;
  const ADMIN = 'owner@example.test'; // an e-mail-shaped admin login: the case a registered user could imitate
  const PASS = 'Test-pass-12345';

  const http = () => request(app.getHttpServer());
  const bearer = (t?: string) => (t ? { Authorization: `Bearer ${t}` } : {});
  const price = async () => (await prisma.productVariant.findUnique({ where: { id: variantId } }))!.price;
  const patchPrice = (token?: string) => http().patch(`/api/product/variant/${variantId}`).set(bearer(token)).send({ price: 1 });

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true })); // as in main.ts
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    await app.init();
    prisma = mod.get(PrismaService);

    const tables: { tablename: string }[] = await prisma.$queryRawUnsafe(`select tablename from pg_tables where schemaname = 'public' and tablename not like '\\\\_prisma%'`);
    await prisma.$executeRawUnsafe(`truncate ${tables.map((t) => `"${t.tablename}"`).join(',')} restart identity cascade`);

    await mod.get(AdminService).create({ username: ADMIN, password: PASS } as any);
    const cat = await prisma.category.create({ data: { name: 'Смартфоны', slug: 'smartfony-t' } });
    const brand = await prisma.brand.create({ data: { name: 'Apple' } });
    const color = await prisma.color.create({ data: { name: 'Black' } });
    const mem = await prisma.memory.create({ data: { name: '256 гб' } });
    const product = await prisma.product.create({ data: { title: 'iPhone Test', slug: 'iphone-test', brandId: brand.id, categoryId: cat.id } });
    variantId = (await prisma.productVariant.create({ data: { productId: product.id, memoryId: mem.id, colorId: color.id, price: 100000 } })).id;
  }, 60000);
  afterAll(() => app?.close());

  const adminLogin = async () => (await http().post('/api/auth/login-admin').send({ username: ADMIN, password: PASS }).expect(201)).body;

  it('real login works with the same response shape, and the token opens the guarded routes', async () => {
    const res = await adminLogin();
    expect(Object.keys(res).sort()).toEqual(['access_token', 'name', 'role']);
    expect(res.role).toBe('OWNER');
    const r = await patchPrice(res.access_token);
    expect(r.status).toBe(200);
    expect(await price()).toBe(1);
    await prisma.productVariant.update({ where: { id: variantId }, data: { price: 100000 } });
  });

  it('wrong password gives no token', async () => {
    const res = await http().post('/api/auth/login-admin').send({ username: ADMIN, password: 'nope' });
    expect(res.body?.access_token).toBeUndefined();
  });

  it('a registered site user — even with the administrator\'s login as e-mail — cannot change a price', async () => {
    // public registration (POST /users) hands out a token: this is the whole attack path
    const reg = await http().post('/api/users').send({ email: ADMIN, password: 'attacker-pass' });
    expect(reg.status).toBe(201);
    const cookies: string[] = reg.headers['set-cookie'] as any;
    const token = decodeURIComponent(cookies.find((c) => c.startsWith('access_token='))!.split(';')[0].split('=')[1]);
    expect(token.split('.')).toHaveLength(3);

    for (const [method, path] of [['patch', `/api/product/variant/${variantId}`], ['patch', '/api/product/1'], ['delete', '/api/product/1'], ['post', '/api/product'], ['delete', '/api/banner/x'], ['post', '/api/blog'], ['post', '/api/info'], ['post', '/api/simtype'], ['post', '/api/service-model'], ['get', '/api/users'], ['post', '/api/users/reset-password']]) {
      const r = await (http() as any)[method](path).set(bearer(token)).send({ price: 1, emailOrUsername: ADMIN });
      expect([401, 403]).toContain(r.status);
    }
    expect(await price()).toBe(100000);
    expect(await prisma.product.count()).toBe(1);
    // and the staff-only /staff routes agree
    expect((await http().get('/api/staff/me').set(bearer(token))).status).toBe(401);
  });

  it('no token: the same routes are closed, the public ones open', async () => {
    expect([401, 403]).toContain((await patchPrice()).status);
    expect([401, 403]).toContain((await http().delete('/api/product/1')).status);
    expect([401, 403]).toContain((await http().get('/api/users')).status);
    expect((await http().get('/api/product/all/1/10')).status).toBe(200);
    expect((await http().get(`/api/product/slug/iphone-test`)).status).toBe(200);
    expect((await http().get('/api/simtype')).status).toBe(200);
    expect(await price()).toBe(100000);
  });

  it('the site user can still use his own session (UserGuard) and the admin token is not a user session', async () => {
    const login = await http().post('/api/users/login').send({ email: ADMIN, password: 'attacker-pass' });
    expect(login.status).toBe(201);
    const userCookie = (login.headers['set-cookie'] as any).find((c: string) => c.startsWith('access_token=')).split(';')[0];
    expect((await http().patch('/api/users').set('Cookie', userCookie).send({ firstName: 'A' })).status).toBeLessThan(400);
    const adminToken = (await adminLogin()).access_token;
    expect((await http().patch('/api/users').set('Cookie', `access_token=${adminToken}`).send({ firstName: 'A' })).status).toBe(401);
  });

  it('saves two pickup points and exposes only validated public fields', async () => {
    const token = (await adminLogin()).access_token;
    const value = {
      title: 'Вэйл Стор', banner: false,
      points: ['bukharest', 'nevsky'].map(id => ({
        id, active: id === 'nevsky', address: 'Магазин ' + id, metro: 'Метро', hours: 'Ежедневно', note: '',
      })),
    };
    const save = (data: unknown) => http().put('/api/settings/stores').set(bearer(token)).send({ value: data });
    await save({ ...value, extra: 'internal' }).expect(200);
    await save({ ...value, points: [value.points[0]] }).expect(400);
    const result = await http().get('/api/settings/public/stores').expect(200);
    expect(result.body).toEqual(value);
  });
});
