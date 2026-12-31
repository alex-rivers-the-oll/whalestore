// Goes through the real LeadService.create() and the real MarketingService; only the database and Telegram are replaced.
import { BadRequestException } from '@nestjs/common';
import { LeadService } from './lead.service';
import { TbankService } from './tbank.service';
import { LeadTelegramService } from './lead-telegram.service';
import { MarketingService } from 'src/marketing/marketing.service';
import { toPublic } from 'src/settings/settings.keys';

const VARIANTS = [
  // iPhone: price lives on the SIM rows
  { id: 'v-iphone', productId: 1, product: { categoryId: 1 }, price: 0, simTypes: [{ id: 'sim-esim', price: 102390 }, { id: 'sim-both', price: 0 }] },
  { id: 'v-case', productId: 2, product: { categoryId: 4 }, price: 1990, simTypes: [] },
];

function setup() {
  const state: any = { leads: [], promoUsed: 0 };
  const prisma: any = {
    productVariant: { findMany: jest.fn(async ({ where }: any) => VARIANTS.filter(v => where.id.in.includes(v.id))) },
    staticAccessory: { findMany: jest.fn(async ({ where }: any) => [{ slug: 'acc-glass-iphone-17', price: 990 }].filter(a => where.slug.in.includes(a.slug))) },
    promo: {
      findUnique: jest.fn(async ({ where }: any) => where.code === 'SALE10' ? { code: 'SALE10', on: true, until: null, limit: 0, used: 0, minSum: 0, type: 'PCT', value: 10 } : null),
      update: jest.fn(async () => { state.promoUsed++; }),
    },
    lead: {
      create: jest.fn(async ({ data }: any) => { state.leads.push(data); return { id: 'L1', ...data }; }),
      findUnique: jest.fn(async () => ({ id: 'L1', number: 1, tgStatus: 'SENT', type: 'ORDER', rows: [], totalSum: 0 })),
      update: jest.fn(),
    },
  };
  const tg: any = { send: jest.fn(async () => ({ message_id: 1 })), buildText: () => '' };
  const settings: any = { get: jest.fn(async () => ({})), set: jest.fn() };
  const svc = new LeadService(prisma, tg, settings, new MarketingService(prisma), new TbankService());
  return { svc, prisma, state, settings };
}

const order = (o: any = {}) => ({
  type: 'ORDER', name: 'Test', phone: '+79990000000', consent: true, rows: [{ k: 'Клиент', v: 'Test' }],
  payload: { products: [{ count: 1, product: { id: 1 }, selectedVariant: { id: 'v-iphone' }, selectedSimtype: { id: 'sim-esim', price: 102390 } }], payment: { method: 'cash' } },
  totalSum: 102390,
  ...o,
}) as any;

describe('LeadService.create — order total check', () => {
  it('prices a ready-made accessory from the StaticAccessory table, not from the request', async () => {
    const { svc } = setup();
    const acc = { count: 1, product: { id: 'acc-glass-iphone-17' }, selectedVariant: { id: 'acc-glass-iphone-17-v', price: 1 } };
    await expect(svc.create(order({ payload: { products: [acc], payment: { method: 'cash' } }, totalSum: 990 }), 'ip-acc')).resolves.toMatchObject({ ok: true });
    await expect(svc.create(order({ payload: { products: [acc], payment: { method: 'cash' } }, totalSum: 1 }), 'ip-acc2')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts an honest cash order', async () => {
    const { svc, state } = setup();
    await expect(svc.create(order(), '1.1.1.1')).resolves.toMatchObject({ ok: true });
    expect(state.leads[0].totalSum).toBe(102390);
    expect(state.leads[0].payload.verifiedGoods).toBe(102390);
  });

  it('Долями: prices by the trusted category, the quote and the order agree', async () => {
    const { svc, settings, state } = setup();
    settings.get.mockResolvedValue({ round: 10, pay: [{ k: 'dolyami', m: 15 }], dolyamiCategoryMarkup: { 1: 10, 4: 0 } });
    const payload: any = order().payload;
    payload.products[0].product.categoryId = 4; // the request's category is ignored: the database one (1) is used
    payload.products.push({ count: 2, product: { id: 'acc-glass-iphone-17' }, selectedVariant: { id: 'acc-glass-iphone-17-v' } });
    const { total } = await svc.quoteDolyami(payload.products, 'ip');
    expect(total).toBe(112630 + 1980); // phone +10 %, two static accessories (category 4) +0 %
    payload.payment = { method: 'dolyami', goodsTotal: total };
    await expect(svc.create(order({ payload, totalSum: total }), 'ip')).resolves.toMatchObject({ ok: true });
    expect(state.leads[0].payload.verifiedGoods).toBe(total);
    // the admin changed the markup after the buyer saw the price
    settings.get.mockResolvedValue({ dolyamiCategoryMarkup: { 1: 5, 4: 0 } });
    await expect(svc.create(order({ payload, totalSum: total }), 'ip2')).rejects.toThrow('Цены изменились');
    expect(state.leads).toHaveLength(1);
  });

  it('Долями: a category without its own markup takes the general one', async () => {
    const { svc, settings } = setup();
    settings.get.mockResolvedValue({ round: 10, pay: [{ k: 'dolyami', m: 20 }], dolyamiCategoryMarkup: { 4: 0 } });
    await expect(svc.quoteDolyami(order().payload.products, 'ip')).resolves.toEqual({ total: 122870 });
  });

  it('Долями: refuses a variant that went out of stock', async () => {
    const { svc, prisma, state } = setup();
    const payload: any = order().payload;
    const { total } = await svc.quoteDolyami(payload.products, 'ip');
    payload.payment = { method: 'dolyami', goodsTotal: total };
    prisma.productVariant.findMany.mockResolvedValue([{ ...VARIANTS[0], isAvailable: false }]);
    await expect(svc.create(order({ payload, totalSum: total }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.quoteDolyami(payload.products, 'ip')).rejects.toBeInstanceOf(BadRequestException);
    expect(state.leads).toHaveLength(0);
  });

  it('Долями: category markups stay private, a switched-off method is refused', async () => {
    const { svc, settings } = setup();
    const cfg = { round: 10, pay: [{ k: 'dolyami', m: 15, on: false }], dolyamiCategoryMarkup: { 1: 10 } };
    expect(toPublic('price', cfg)).toEqual({ round: 10, pay: [{ k: 'dolyami', m: 15, on: false }] });
    settings.get.mockResolvedValue(cfg);
    await expect(svc.quoteDolyami(order().payload.products, 'ip')).rejects.toThrow('недоступна');
    const payload = { ...order().payload, payment: { method: 'dolyami' } };
    await expect(svc.create(order({ payload, totalSum: 117750 }), 'ip')).rejects.toThrow('недоступна');
  });

  it.each([['qr', 114680], ['card', 117750], ['halva', 117750], ['split', 117750], ['dolyami', 117750]])('%s: pays the marked-up price', async (method, total) => {
    const { svc } = setup();
    const payload = { ...order().payload, payment: { method } };
    await expect(svc.create(order({ payload, totalSum: total }), 'ip')).resolves.toMatchObject({ ok: true });
  });

  it('rejects the cash price when the card is chosen, and does not touch promo or the lead table', async () => {
    const { svc, state, prisma } = setup();
    const payload = { ...order().payload, payment: { method: 'card' } };
    await expect(svc.create(order({ payload, totalSum: 102390, promoCode: 'SALE10' }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
    expect(state.leads).toHaveLength(0);
    expect(state.promoUsed).toBe(0);
    expect(prisma.lead.create).not.toHaveBeenCalled();
  });

  it('rejects a forged unit price, a forged variant id and a forged product id', async () => {
    const { svc } = setup();
    const p = order().payload.products[0];
    const bad = [
      { ...p, selectedSimtype: { id: 'sim-esim', price: 1 }, selectedVariant: { id: 'v-iphone', price: 1 } }, // DB price wins -> total 1 is too low
      { ...p, selectedVariant: { id: 'acc-fake-v', price: 1 } },
      { ...p, product: { id: 2 } }, // iPhone variant sent as another product
      { ...p, selectedSimtype: { id: 'sim-both', price: 99999 } }, // unpriced SIM
    ];
    for (const b of bad) {
      await expect(svc.create(order({ payload: { products: [b] }, totalSum: 1 }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('prices a static accessory from the server table', async () => {
    const { svc } = setup();
    const acc = { count: 2, product: { id: 'acc-glass-iphone-17' }, selectedVariant: { id: 'acc-glass-iphone-17-v', price: 1 } };
    await expect(svc.create(order({ payload: { products: [acc] }, totalSum: 2 }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.create(order({ payload: { products: [acc] }, totalSum: 1980 }), 'ip')).resolves.toMatchObject({ ok: true });
  });

  it('promo: the discount is computed on the server and cannot be exceeded', async () => {
    const { svc, state } = setup();
    const payload = { ...order().payload, payment: { method: 'card' } };
    // 117 750 - 10 % = 105 975 is what the site shows
    await expect(svc.create(order({ payload, totalSum: 105975, promoCode: 'SALE10' }), 'ip')).resolves.toMatchObject({ ok: true });
    expect(state.promoUsed).toBe(1);
    // asking for more than the promo gives
    await expect(svc.create(order({ payload, totalSum: 90000, promoCode: 'SALE10' }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
    // a code that does not exist gives nothing
    await expect(svc.create(order({ payload, totalSum: 105975, promoCode: 'NOPE' }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('services and delivery only add: an order with services is accepted', async () => {
    const { svc } = setup();
    await expect(svc.create(order({ totalSum: 102390 + 3000 }), 'ip')).resolves.toMatchObject({ ok: true });
  });

  it('other lead types are not touched by the check', async () => {
    const { svc } = setup();
    await expect(svc.create({ type: 'QUICK', phone: '+79990000000', consent: true, rows: [{ k: 'a', v: 'b' }], totalSum: 1 } as any, 'ip')).resolves.toMatchObject({ ok: true });
  });
});

describe('LeadService.chat — what the managers get about a visitor (there is no personal account)', () => {
  const chatSetup = (notify: any = {}) => {
    const { svc, prisma } = setup();
    const real = new LeadTelegramService();
    const sent: string[] = [];
    const edits: { text: string; state: any }[] = [];
    (svc as any).settings.get = jest.fn(async () => notify);
    (svc as any).tg = {
      buildText: real.buildText.bind(real), buildChatText: real.buildChatText.bind(real),
      send: jest.fn(async (_id: string, text: string) => { sent.push(text); return { message_id: 5 }; }),
      edit: jest.fn(async (_id: string, _m: number, text: string, _o: any, state: any) => { edits.push({ text, state }); }),
    };
    const rows: any = { value: null };
    const tick = () => new Promise((r) => setTimeout(r, 2)); // a real database is not instant: lets parallel requests race
    prisma.lead.findUnique = jest.fn(async () => { await tick(); return rows.value; });
    prisma.lead.create = jest.fn(async ({ data }: any) => { await tick(); rows.value = { id: 'L1', status: 'NEW', tgMessageId: null, ...data }; return rows.value; });
    prisma.lead.update = jest.fn(async ({ data }: any) => { await tick(); rows.value = { ...rows.value, ...data }; return rows.value; });
    return { svc, prisma, sent, edits, rows };
  };
  const msg = (o: any = {}) => ({ session: 's1', role: 'user', text: 'Хочу iPhone', page: '/product/apple-iphone-18-pro', ...o }) as any;

  it('the first message creates a CHAT lead with the page, where the visitor came from, the device and the cart', async () => {
    const { svc, prisma } = chatSetup();
    await svc.chat(msg({ pageTitle: 'Apple iPhone 18 Pro', referrer: 'yandex.ru', device: 'телефон', cart: [{ title: 'iPhone 18 Pro', label: '256 ГБ · Black', price: 113590, count: 1 }] }), 'ip');
    const data = prisma.lead.create.mock.calls[0][0].data;
    expect(data.type).toBe('CHAT');
    const text = JSON.stringify(data.rows);
    for (const part of ['/product/apple-iphone-18-pro', 'Apple iPhone 18 Pro', 'yandex.ru', 'телефон', 'iPhone 18 Pro · 256 ГБ · Black', '113']) expect(text).toContain(part);
    expect(data.customerId).toBeUndefined();
  });

  it('a contact is accepted only with the consent to process personal data', async () => {
    const { svc } = chatSetup();
    await expect(svc.chat(msg({ contact: '+7 999 000 00 00' }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.chat(msg({ contact: '+7 999 000 00 00', consent: false }), 'ip')).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.chat(msg({ contact: '+7 999 000 00 00', consent: true }), 'ip')).resolves.toEqual({ ok: true });
  });

  it('without a contact nothing goes to Telegram, but every message is kept in the lead', async () => {
    const { svc, sent, edits, rows } = chatSetup();
    await svc.chat(msg(), 'ip');
    await svc.chat(msg({ role: 'bot', text: 'Ответ' }), 'ip');
    await svc.chat(msg({ text: 'Позвать менеджера', escalate: true }), 'ip');
    expect(sent).toHaveLength(0);
    expect(edits).toHaveLength(0);
    expect(rows.value.payload.messages.map((m: any) => m.text)).toEqual(['Хочу iPhone', 'Ответ', 'Позвать менеджера']);
  });

  it('a contact sends one post with the card and the transcript; later messages only edit it', async () => {
    const { svc, prisma, sent, edits, rows } = chatSetup();
    const contact = { contact: '@ivan', name: 'Иван', consent: true, text: 'Оставил контакт', cart: [{ title: 'AirTag', price: 3490, count: 2 }] };
    await svc.chat(msg(), 'ip');
    await svc.chat(msg(contact), 'ip');
    expect(sent).toHaveLength(1);
    for (const part of ['Иван', '@ivan', '/product/apple-iphone-18-pro', 'AirTag', '× 2', 'Переписка', '👤 Хочу iPhone']) expect(sent[0]).toContain(part);
    expect(rows.value).toMatchObject({ name: 'Иван', consent: true, tgMessageId: 5 });
    expect(rows.value.phone).toBeFalsy(); // a Telegram nick is not a phone number
    expect(JSON.stringify(rows.value.rows)).toContain('@ivan');

    rows.value = { ...rows.value, status: 'IN_WORK', takenBy: '@manager1' };
    await svc.chat(msg({ text: 'Ещё вопрос' }), 'ip');
    expect(sent).toHaveLength(1);
    expect(edits).toHaveLength(1);
    expect(edits[0].text).toContain('👤 Ещё вопрос');
    expect(edits[0].state).toEqual({ status: 'IN_WORK', takenBy: '@manager1' }); // the «В работе» mark survives the edit
    expect(prisma.lead.create).toHaveBeenCalledTimes(1);
  });

  it('a post sent without a contact (before this change) is not edited silently: the contact sends a new one', async () => {
    const { svc, sent, edits, rows } = chatSetup();
    await svc.chat(msg(), 'ip');
    rows.value = { ...rows.value, tgMessageId: 3 };
    await svc.chat(msg({ contact: '@ivan', consent: true }), 'ip');
    expect(sent).toHaveLength(1);
    expect(edits).toHaveLength(0);
  });

  it('parallel messages of one chat do not overwrite each other', async () => {
    const { svc, prisma, rows } = chatSetup();
    await Promise.all(['1', '2', '3', '4'].map(text => svc.chat(msg({ text }), 'ip')));
    expect(prisma.lead.create).toHaveBeenCalledTimes(1);
    expect(rows.value.payload.messages.map((m: any) => m.text)).toEqual(['1', '2', '3', '4']);
  });

  it('the «Чат» switch in the admin turns the posts off', async () => {
    const { svc, sent, rows } = chatSetup({ ev: { chat: false } });
    await svc.chat(msg({ contact: '@ivan', consent: true }), 'ip');
    await svc.chat(msg({ text: 'ещё' }), 'ip');
    expect(sent).toHaveLength(0);
    expect(rows.value.payload.messages).toHaveLength(2);
  });

  it('a long chat fits the Telegram limit and keeps the latest messages; visitor text is escaped', () => {
    const tg = new LeadTelegramService();
    const text = tg.buildChatText([{ k: 'Контакт', v: '@ivan' }], [...Array.from({ length: 200 }, (_, i) => ({ role: 'user', text: `<b>${i} ${'&'.repeat(80)}` })), { role: 'user', text: 'последнее' }]);
    expect(text.length).toBeLessThanOrEqual(4000);
    expect(text).toContain('последнее');
    expect(text).toContain('начало переписки — в админке');
    expect(text).not.toMatch(/<b>\d/);
    expect(text.endsWith('</i>')).toBe(true);
  });
});

describe('LeadService.retryFailed — leads Telegram did not take are sent again', () => {
  const make = (failing: string[], err = 'EFATAL: Error: Client network socket disconnected before secure TLS connection was established') => {
    const { svc, prisma } = setup();
    const tg: any = (svc as any).tg;
    prisma.lead.findMany = jest.fn(async () => failing.map(id => ({ id })));
    prisma.lead.findUnique = jest.fn(async ({ where }: any) => ({ id: where.id, number: 1, type: 'HELP', rows: [], totalSum: null }));
    return { svc, prisma, tg, err };
  };

  it('sends every failed lead of the last 48 hours, oldest first', async () => {
    const { svc, prisma, tg } = make(['A', 'B', 'C']);
    await expect(svc.retryFailed(Date.parse('2026-12-08T12:00:00Z'))).resolves.toEqual({ sent: 3, failed: 0 });
    expect(tg.send).toHaveBeenCalledTimes(3);
    const q = prisma.lead.findMany.mock.calls[0][0];
    expect(q.where.tgStatus).toBe('FAILED');
    expect(q.where.createdAt.gte.toISOString()).toBe('2026-12-06T12:00:00.000Z');
    expect(q.orderBy).toEqual({ createdAt: 'asc' });
    expect(prisma.lead.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ tgStatus: 'SENT' }) }));
  });

  it('stops at the first network error: Telegram is still unreachable', async () => {
    const { svc, tg, err } = make(['A', 'B', 'C']);
    tg.send.mockRejectedValue(new Error(err));
    await expect(svc.retryFailed()).resolves.toEqual({ sent: 0, failed: 1 });
    expect(tg.send).toHaveBeenCalledTimes(1);
  });

  it('a message Telegram refuses itself does not block the others and is given up after a few rounds', async () => {
    const { svc, tg } = make(['BAD', 'OK']);
    tg.send.mockImplementation(async (id: string) => { if (id === 'BAD') throw new Error('ETELEGRAM: 400 Bad Request: message is too long'); return { message_id: 5 }; });
    await expect(svc.retryFailed()).resolves.toEqual({ sent: 1, failed: 1 });
    for (let i = 0; i < 20; i++) await svc.retryFailed();
    expect(tg.send.mock.calls.filter(([id]: any) => id === 'BAD').length).toBe(LeadService.RETRY_MAX_TRIES);
  });

  it('one lead is never posted twice at the same time', async () => {
    const { svc, tg } = make([]);
    let release: () => void = () => undefined;
    tg.send.mockImplementationOnce(() => new Promise(res => { release = () => res({ message_id: 1 }); }));
    const first = svc.dispatch('A');
    await new Promise(r => setImmediate(r));
    await expect(svc.dispatch('A')).resolves.toEqual({ ok: false, error: 'Уже отправляется' });
    release();
    await expect(first).resolves.toEqual({ ok: true });
    expect(tg.send).toHaveBeenCalledTimes(1);
  });
});

describe('LeadService.create — pickup end to end with a local database stub', () => {
  const point = { id: 'nevsky', address: 'Невский проспект, д. 150', active: true };
  const make = () => {
    const input = order({ address: 'old address' });
    Object.assign(input.payload, { deltype: 'pickup', pickupId: point.id, pickupAddress: point.address });
    return input;
  };

  it('stores the chosen address in the payload and the manager delivery row', async () => {
    const { svc, state, settings } = setup();
    settings.get.mockResolvedValueOnce({ points: [point] });
    await svc.create(make(), 'local-pickup');
    expect(state.leads[0].payload).toMatchObject({ pickupId: point.id, pickupAddress: point.address });
    expect(state.leads[0].rows).toContainEqual({ k: 'Получение', v: 'Самовывоз — ' + point.address });
  });

  it.each([{ active: false }, { address: 'Новый адрес' }])('rejects a stale choice before redeeming promos or saving orders %j', async patch => {
    const { svc, state, settings } = setup();
    settings.get.mockResolvedValueOnce({ points: [{ ...point, ...patch }] });
    await expect(svc.create({ ...make(), promoCode: 'SALE10' }, 'local-stale')).rejects.toThrow('Условия самовывоза');
    expect(state.leads).toHaveLength(0);
    expect(state.promoUsed).toBe(0);
  });
});
