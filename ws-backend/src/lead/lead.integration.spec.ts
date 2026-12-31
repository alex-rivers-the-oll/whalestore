// Full server path: HTTP -> ValidationPipe (same options as main.ts) -> LeadController -> LeadService -> MarketingService -> real PostgreSQL.
// Run with `npm run test:integration` (serial: the suites share one database and truncate it). Needs an isolated database: INTEGRATION_DB_URL=postgresql://user@localhost:5432/<name containing "test"> (schema via `prisma db push`).
// Telegram is a local stub (TELEGRAM_API_URL); nothing leaves the machine. Without INTEGRATION_DB_URL the suite is skipped.
import * as http from 'http';
import * as request from 'supertest';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AdminGuard } from 'src/auth/admin.guard';
import { AuditInterceptor } from 'src/staff/audit.interceptor';
import { StaffGuard } from 'src/staff/staff.guard';
import { CrmService } from 'src/crm/crm.service';
import { PromoController } from 'src/marketing/marketing.controller';
import { MarketingService } from 'src/marketing/marketing.service';
import { resetRateLimits } from 'src/common/rate-limit';
import { PrismaService } from 'src/prisma.service';
import { SettingsService } from 'src/settings/settings.service';
import { LeadController } from './lead.controller';
import { LeadService } from './lead.service';
import { LeadTelegramService } from './lead-telegram.service';
import { TbankService } from './tbank.service';

const DB = process.env.INTEGRATION_DB_URL || '';
const d = DB && /test/i.test(new URL(DB).pathname) ? describe : describe.skip;

d('POST /api/lead — full server path on a real database', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let crm: CrmService;
  let tg: http.Server;
  const telegram: string[] = [];
  let ipN = 0;
  const fx: any = {};

  const post = (body: any) => request(app.getHttpServer()).post('/api/lead').set('x-forwarded-for', `10.0.0.${++ipN}`).send(body);
  const line = (count = 1, simId = fx.simId) => ({ count, product: { id: fx.productId }, selectedVariant: { id: fx.variantId }, selectedSimtype: { id: simId } });
  const order = (o: any = {}) => ({
    type: 'ORDER', name: 'Тест', phone: '+79990000000', consent: true, source: '/checkout',
    rows: [{ k: 'Клиент', v: 'Тест' }, { k: 'Товары', v: 'iPhone Test (256 ГБ) — 1 × 100 000 ₽ = 100 000 ₽' }, { k: 'Получение', v: 'Самовывоз' }, { k: 'Итого', v: '100 000 ₽' }],
    payload: { products: [line()], payment: { method: 'cash', label: 'Наличными' }, deltype: 'pickup' },
    totalSum: 100000,
    ...o,
  });
  const snapshot = async () => ({
    leads: await prisma.lead.count(),
    promoUsed: (await prisma.promo.findUnique({ where: { code: 'SALE10' } }))!.used,
  });

  // Each test has its own customer scenario. Keep limits active within a scenario.
  beforeEach(() => resetRateLimits());

  beforeAll(async () => {
    tg = http.createServer((req, res) => {
      let b = '';
      req.on('data', (c) => (b += c));
      req.on('end', () => { telegram.push(decodeURIComponent(b.replace(/\+/g, ' '))); res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: true, result: { message_id: telegram.length } })); });
    });
    await new Promise<void>((r) => tg.listen(0, '127.0.0.1', r));
    process.env.DATABASE_URL = DB;
    process.env.TELEGRAM_BOT_TOKEN = '123:TEST';
    process.env.TELEGRAM_CHAT_ID = '-100';
    process.env.TELEGRAM_API_URL = `http://127.0.0.1:${(tg.address() as any).port}`;

    const mod = await Test.createTestingModule({
      controllers: [LeadController, PromoController],
      providers: [PrismaService, SettingsService, MarketingService, LeadService, LeadTelegramService, TbankService, CrmService],
    })
      .overrideGuard(AdminGuard).useValue({ canActivate: () => true })
      .overrideGuard(StaffGuard).useValue({ canActivate: () => true })
      .overrideInterceptor(AuditInterceptor).useValue({ intercept: (_c: any, next: any) => next.handle() })
      .compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true })); // as in main.ts
    app.setGlobalPrefix('api');
    await app.init();
    prisma = mod.get(PrismaService);
    crm = mod.get(CrmService);

    // the database is dedicated to tests (name checked above): start every run from empty tables
    const tables: { tablename: string }[] = await prisma.$queryRawUnsafe(`select tablename from pg_tables where schemaname = 'public' and tablename not like '\\_prisma%'`);
    await prisma.$executeRawUnsafe(`truncate ${tables.map((t) => `"${t.tablename}"`).join(',')} restart identity cascade`);

    // fixtures live only in the throw-away test database
    const cat = await prisma.category.create({ data: { name: 'Смартфоны', slug: 'smartfony-t' } });
    const brand = await prisma.brand.create({ data: { name: 'Apple' } });
    const color = await prisma.color.create({ data: { name: 'Black' } });
    const mem = await prisma.memory.create({ data: { name: '256 гб' } });
    const sim = await prisma.simType.create({ data: { name: 'eSIM' } });
    const product = await prisma.product.create({ data: { title: 'iPhone Test', slug: 'iphone-test', brandId: brand.id, categoryId: cat.id } });
    const variant = await prisma.productVariant.create({ data: { productId: product.id, memoryId: mem.id, colorId: color.id, price: 0 } });
    const vs = await prisma.productVariantSimType.create({ data: { productVariantId: variant.id, simTypeId: sim.id, price: 100000 } });
    Object.assign(fx, { productId: product.id, variantId: variant.id, simId: vs.id });
    await prisma.promo.create({ data: { code: 'SALE10', type: 'PCT', value: 10 } });
  }, 30000); // cold start compiles the whole import graph

  afterAll(async () => { await app?.close(); await new Promise((r) => tg?.close(r)); });

  it('cash order: validated, saved with payment + verifiedGoods + totalSum, sent to Telegram', async () => {
    const res = await post(order()).expect(201);
    expect(res.body).toMatchObject({ ok: true, telegram: 'SENT' });
    expect(res.body.number).toMatch(/^WS-\d+$/);
    const lead: any = await prisma.lead.findUnique({ where: { id: res.body.id } });
    expect(lead.totalSum).toBe(100000);
    expect(lead.payload.payment).toEqual({ method: 'cash', label: 'Наличными' });
    expect(lead.payload.verifiedGoods).toBe(100000);
    expect(lead.consent).toBe(true);
    const msg = telegram[telegram.length - 1];
    expect(msg).toContain('Новый заказ ' + res.body.number);
    expect(msg).toContain('Итого: 100 000 ₽');
  });

  it('card order with a promo code: every side effect lands in the database', async () => {
    const before = await snapshot();
    // goods(card) 115 000; promo 10 % of goods = 11 500
    const pay = 115000 - 11500;
    const body = order({
      payload: { products: [line()], payment: { method: 'card', label: 'Картой' }, deltype: 'pickup' },
      rows: [{ k: 'Клиент', v: 'Тест' }, { k: 'Товары', v: 'iPhone Test (256 ГБ) — 1 × 100 000 ₽ = 100 000 ₽' }, { k: 'Оплата', v: 'Картой (+15% к цене наличными)' }, { k: 'Получение', v: 'Самовывоз' }, { k: 'Итого', v: `${pay} ₽` }],
      totalSum: pay, promoCode: 'SALE10',
    });
    const res = await post(body).expect(201);
    const after = await snapshot();
    expect(after).toEqual({ leads: before.leads + 1, promoUsed: before.promoUsed + 1 });
    const lead: any = await prisma.lead.findUnique({ where: { id: res.body.id } });
    expect(lead).toMatchObject({ totalSum: pay, customerId: null });
    expect(lead.payload).toMatchObject({ verifiedGoods: 115000, payment: { method: 'card' }, promo: { code: 'SALE10', discount: 11500 } });
    expect(telegram[telegram.length - 1]).toContain('💳 <b>Оплата:</b> Картой');

    // admin order view (CrmService.order): chosen payment method and the amount to pay, not the cash sum of the lines
    const view: any = await crm.order(res.body.id);
    expect(view).toMatchObject({ pay: 'Картой', total: pay });
  });

  it('an order without the consent flag is refused by the API and nothing is saved', async () => {
    const before = await snapshot();
    for (const consent of [undefined, false]) {
      const body: any = order({ consent });
      if (consent === undefined) delete body.consent;
      expect((await post(body)).status).toBe(400);
    }
    expect(await snapshot()).toEqual(before);
  });

  it('an underpaid order is rejected and leaves no trace (no lead, no promo used)', async () => {
    const before = await snapshot();
    const cheat = order({ payload: { products: [line()], payment: { method: 'card' } }, totalSum: 100000, promoCode: 'SALE10' });
    const res = await post(cheat).expect(400);
    expect(res.body.message).toContain('Цены изменились');
    expect(await snapshot()).toEqual(before);
  });

  it('forged data in the request cannot lower the price', async () => {
    const before = await snapshot();
    const forgedPrice = order({ payload: { products: [{ ...line(), selectedVariant: { id: fx.variantId, price: 1 }, selectedSimtype: { id: fx.simId, price: 1 } }] }, totalSum: 1 });
    await post(forgedPrice).expect(400);
    await post(order({ payload: { products: [{ ...line(), selectedVariant: { id: 'acc-fake-v', price: 1 } }] }, totalSum: 1 })).expect(400);
    await post(order({ payload: { products: [{ ...line(), product: { id: fx.productId + 999 } }] } })).expect(400); // variant of another product
    await post(order({ payload: { products: [{ ...line(), count: -5 }] }, totalSum: 1 })).expect(400);
    // an attacker-supplied verifiedGoods is overwritten by the server value
    const res = await post(order({ payload: { products: [line()], verifiedGoods: 1 } })).expect(201);
    expect((await prisma.lead.findUnique({ where: { id: res.body.id } }) as any).payload.verifiedGoods).toBe(100000);
    expect((await snapshot()).leads).toBe(before.leads + 1);
  });

  it('DTO validation: bad types are rejected, unknown fields are dropped', async () => {
    await post(order({ totalSum: 'abc' })).expect(400);
    await post(order({ totalSum: 1.5 })).expect(400);
    await post(order({ type: 'HACK' })).expect(400);
    await post(order({ rows: 'nope' })).expect(400);
    const res = await post({ ...order(), isAdmin: true, status: 'DONE', takenBy: 'me' }).expect(201);
    expect(await prisma.lead.findUnique({ where: { id: res.body.id } })).toMatchObject({ status: 'NEW', takenBy: null });
  });

  it('the promo public check answers in the shape the checkout expects', async () => {
    expect((await request(app.getHttpServer()).post('/api/promo/check').send({ code: 'sale10', sum: 115000 }).expect(200)).body).toMatchObject({ ok: true, code: 'SALE10', discount: 11500 });
    expect((await request(app.getHttpServer()).post('/api/promo/check').send({ code: 'NOPE', sum: 100 }).expect(200)).body).toEqual({ ok: false, message: 'Промокод не найден' });
    await request(app.getHttpServer()).post('/api/promo/check').send({ code: 'x', sum: 1.5 }).expect(400);
  });

  it.each([
    ['QUICK', [['Модель', 'iPhone 15'], ['Телефон', '+79990000001']]],
    ['TRADE', [['Старое устройство', 'iPhone 13'], ['Оценка', '30 000 ₽']]],
    ['REPAIR', [['Устройство', 'iPhone 15'], ['Проблема', 'Экран']]],
    ['HELP', [['Имя', 'Тест'], ['Согласие на обработку данных', 'Да']]],
    ['SPECIAL', [['Что привезти', 'iPhone 17 Pro Max']]],
    ['PICKER', [['Бюджет', '100 000 ₽']]],
  ])('%s requests (not orders) are untouched by the order check', async (type, rows) => {
    const res = await post({ type, name: 'Тест', phone: '+79990000001', consent: true, totalSum: 123, rows: (rows as string[][]).map(([k, v]) => ({ k, v })), payload: { productId: 1 } }).expect(201);
    expect(await prisma.lead.findUnique({ where: { id: res.body.id } })).toMatchObject({ type, totalSum: 123 });
  });

  it('points, certificates and addresses of the removed personal account are dropped by the whitelist and change nothing', async () => {
    const res = await post(order({ pointsUsed: 5000, certificateCode: 'WS-GIFT-TEST', certificateAmount: 5000, address: 'СПб' })).expect(201);
    expect(await prisma.lead.findUnique({ where: { id: res.body.id } })).toMatchObject({ pointsUsed: 0, customerId: null, totalSum: 100000 });
  });

  it('chat: the contact needs the consent; the lead keeps the name, the contact, the page and the cart', async () => {
    const chat = (b: any) => request(app.getHttpServer()).post('/api/lead/chat').set('x-forwarded-for', `10.1.0.${++ipN}`).send(b);
    const base = { session: 'it-chat-1', role: 'user', text: 'Хочу iPhone', page: '/product/iphone-test', cart: [{ title: 'iPhone Test', label: '256 ГБ', price: 100000, count: 1 }] };
    await chat(base).expect(200);
    await chat({ ...base, contact: '+7 999 000 00 00', name: 'Иван' }).expect(400);
    await chat({ ...base, contact: '+7 999 000 00 00', name: 'Иван', consent: true }).expect(200);
    const lead: any = await prisma.lead.findUnique({ where: { chatSession: 'it-chat-1' } });
    expect(lead).toMatchObject({ type: 'CHAT', name: 'Иван', phone: '+7 999 000 00 00', consent: true, customerId: null });
    const rows = JSON.stringify(lead.rows);
    for (const part of ['Иван', '+7 999 000 00 00', '/product/iphone-test', 'iPhone Test · 256 ГБ']) expect(rows).toContain(part);
    expect(telegram.join('\n')).toContain('iPhone Test');
  });

  it('honeypot is silently ignored', async () => {
    const before = await prisma.lead.count();
    expect((await post({ ...order(), website: 'http://spam' }).expect(201)).body).toEqual({ ok: true });
    expect(await prisma.lead.count()).toBe(before);
  });

  it('Nevsky pickup reaches CRM and Telegram, closing it prevents a second order', async () => {
    const address = 'Невский проспект, д. 150';
    const settings = app.get(SettingsService);
    const store = { id: 'nevsky', address, active: true };
    const body = order();
    Object.assign(body.payload, { pickupId: store.id, pickupAddress: address });
    await settings.set('stores', { points: [store] });
    const res = await post(body).expect(201);
    expect(await crm.order(res.body.id)).toMatchObject({ dlv: 'Самовывоз — ' + address });
    expect(telegram[telegram.length - 1]).toContain(address);
    const before = await snapshot();
    const sent = telegram.length;
    await settings.set('stores', { points: [{ ...store, active: false }] });
    await post(body).expect(400);
    expect(await snapshot()).toEqual(before);
    expect(telegram).toHaveLength(sent);
  });
});
