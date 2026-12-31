import { applyPickup } from '../settings/stores';
import { BadRequestException, HttpException, HttpStatus, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service';
import { ChatMessageDto, CreateLeadDto, UpdateLeadStatusDto } from './dto/create-lead.dto';
import { LeadTelegramService } from './lead-telegram.service';
import { MarketingService } from 'src/marketing/marketing.service';
import { SettingsService } from 'src/settings/settings.service';
import { coversGoods, DOLYAMI, expectedGoods, ONLINE_PAY, payConfig, payKey, priceLine, PricedLine, staticSlugOf, staticVariantId } from './order-check';
import { TbankService } from './tbank.service';

// T-Bank payment statuses the managers are told about (others — NEW, FORM_SHOWED, … — change nothing)
const PAY_STATUS: Record<string, string> = {
  CONFIRMED: '✅ Оплачено онлайн',
  AUTHORIZED: '🟡 Деньги заблокированы — подтвердите платёж в кабинете Т-Банка',
  REJECTED: '❌ Оплата отклонена банком',
  AUTH_FAIL: '❌ Оплата не прошла',
  CANCELED: '❌ Платёж отменён',
  DEADLINE_EXPIRED: '⌛ Покупатель не оплатил вовремя',
  REVERSED: '↩️ Блокировка отменена',
  PARTIAL_REFUNDED: '↩️ Частичный возврат',
  REFUNDED: '↩️ Деньги возвращены',
};
const PAY_ROW = 'Онлайн-оплата';
const orderNo = (n: number) => `WS-${1000 + n}`;

// the server could not reach Telegram at all (as opposed to Telegram refusing this one message)
export const isNetworkError = (e?: string) => /EFATAL|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ENETUNREACH|socket|TLS|timeout/i.test(e || '');

@Injectable()
export class LeadService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(LeadService.name);
  private hits = new Map<string, number[]>();

  // ---- leads Telegram did not take (network down, Telegram blocked for a while): sent again automatically ----
  static readonly RETRY_EVERY_MS = 5 * 60_000;
  static readonly RETRY_WINDOW_MS = 48 * 3600_000; // older failures are left to the «Отправить ещё раз» button
  static readonly RETRY_MAX_TRIES = 12;            // per lead, per process: a message Telegram refuses itself is not retried forever
  private retryTimer?: NodeJS.Timeout;
  private retrying = false;
  private tries = new Map<string, number>();
  private sending = new Set<string>(); // a lead is never posted twice at once (auto retry + the button + the form)

  onModuleInit() {
    if (process.env.JEST_WORKER_ID || process.env.TG_RETRY === 'off') return;
    this.retryTimer = setInterval(() => this.retryFailed().catch(e => this.logger.error(`retry: ${e?.message}`)), LeadService.RETRY_EVERY_MS);
    this.retryTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.retryTimer) clearInterval(this.retryTimer);
  }

  // oldest first; a network error means Telegram is still unreachable: stop and wait for the next round
  async retryFailed(now = Date.now()) {
    if (this.retrying) return { sent: 0, failed: 0 };
    this.retrying = true;
    let sent = 0, failed = 0;
    try {
      const list = await this.prisma.lead.findMany({
        where: { tgStatus: 'FAILED', createdAt: { gte: new Date(now - LeadService.RETRY_WINDOW_MS) } },
        orderBy: { createdAt: 'asc' }, take: 20, select: { id: true },
      });
      for (const { id } of list) {
        const n = this.tries.get(id) || 0;
        if (n >= LeadService.RETRY_MAX_TRIES) continue;
        this.tries.set(id, n + 1);
        const r = await this.dispatch(id);
        if (r.ok) { sent++; this.tries.delete(id); continue; }
        failed++;
        if (isNetworkError(r.error)) break;
      }
      if (this.tries.size > 5000) this.tries.clear();
    } finally {
      this.retrying = false;
    }
    if (sent || failed) this.logger.log(`Telegram retry: sent ${sent}, failed ${failed}`);
    return { sent, failed };
  }

  constructor(private prisma: PrismaService, private tg: LeadTelegramService, private settings: SettingsService, private marketing: MarketingService, private tbank: TbankService) { }

  // не больше 8 заявок в минуту с одного IP
  private limit(ip: string, max = 8) {
    const now = Date.now();
    const list = (this.hits.get(ip) || []).filter(t => now - t < 60_000);
    if (list.length >= max) throw new HttpException('Слишком много заявок, попробуйте через минуту', HttpStatus.TOO_MANY_REQUESTS);
    list.push(now);
    this.hits.set(ip, list);
  }

  // 1) сохраняем в базу  2) отправляем в Telegram. Сбой Telegram не ломает приём заявки.
  async create(dto: CreateLeadDto, ip: string) {
    if (dto.website) return { ok: true }; // бот заполнил honeypot — молча игнорируем
    this.limit(ip);

    const isOrder = dto.type === 'ORDER';

    // сумму заказа проверяем по ценам из базы: до списания промокода
    const payload: any = { ...((dto.payload as any) || {}) };
    if (isOrder && payload.deltype === 'pickup') {
      applyPickup(dto, payload, await this.settings.get('stores', null, true));
    }
    const goods = isOrder ? await this.verifyOrderTotal(dto, payload) : null;

    // промокод: проверяем и списываем до создания заявки
    if (isOrder && dto.promoCode) {
      const r: any = await this.marketing.redeemPromo(dto.promoCode, goods ?? (dto.totalSum || 0));
      if (r.ok) payload.promo = { code: r.code, discount: r.discount };
    }

    const lead = await this.prisma.lead.create({
      data: {
        type: dto.type as any,
        name: dto.name || null,
        phone: dto.phone || null,
        email: dto.email || null,
        source: dto.source || null,
        consent: !!dto.consent,
        totalSum: dto.totalSum ?? null,
        rows: dto.rows as any,
        payload: payload as any,
        ip,
      },
    });

    // online payment (card / SBP / Долями through T-Bank): the payment is created before the post, so the managers see its state
    const payUrl = isOrder ? await this.startPayment(lead, payload, dto) : null;

    await this.dispatch(lead.id);
    const fresh = await this.prisma.lead.findUnique({ where: { id: lead.id }, select: { id: true, number: true, tgStatus: true } });
    return { ok: true, id: lead.id, number: fresh ? orderNo(fresh.number) : undefined, telegram: fresh?.tgStatus, ...(payUrl ? { payUrl } : {}) };
  }

  // The buyer asked to pay now (payload.payment.online) with a method T-Bank takes. Amount = the order total checked above.
  // Every attempt is a row of the Payment table (status ERROR when it could not be created). A failed Init does not lose
  // the order: it stays a normal order, the manager sees why and calls the buyer.
  private async startPayment(lead: { id: string; number: number; rows: any }, payload: any, dto: CreateLeadDto): Promise<string | null> {
    const method = payKey(payload);
    if (payload?.payment?.online !== true || !ONLINE_PAY.includes(method)) return null;
    const rub = Math.round(dto.totalSum || 0);
    const orderId = orderNo(lead.number);
    const base = { leadId: lead.id, provider: 'tbank', method, orderId, amount: rub * 100 };
    const setRow = (state: string) => this.prisma.lead.update({ where: { id: lead.id }, data: { rows: this.withPayRow((lead.rows as any[]) || [], state) } });

    let error = '';
    if (!this.tbank.enabled) error = 'онлайн-оплата не настроена (TBANK_TERMINAL_KEY / TBANK_PASSWORD)';
    else if (rub <= 0) error = 'сумма заказа 0 ₽';
    else {
      try {
        const p = await this.tbank.init({ orderId, amountRub: rub, description: `Заказ ${orderId} · Whale Store`, phone: dto.phone, email: dto.email });
        await this.prisma.payment.create({ data: { ...base, paymentId: p.paymentId, url: p.url, status: 'NEW' } });
        await setRow(`⏳ Ожидает оплаты · ${rub.toLocaleString('ru-RU')} ₽`);
        return p.url;
      } catch (e: any) {
        error = String(e?.message || e).slice(0, 300);
        this.logger.error(`Order ${orderId}: ${error}`);
      }
    }
    await this.prisma.payment.create({ data: { ...base, status: 'ERROR', error } });
    await setRow(`⚠️ Платёж не создан (${error}) — согласуйте оплату с клиентом`);
    return null;
  }

  private withPayRow(rows: { k: string; v: string }[], state: string) {
    const out = rows.filter(r => r.k !== PAY_ROW);
    const at = out.findIndex(r => r.k === 'Оплата');
    out.splice(at < 0 ? out.length : at + 1, 0, { k: PAY_ROW, v: state });
    return out;
  }

  // POST /lead/tbank-notify: T-Bank reports a payment status. Signed with the terminal password; anything else is refused.
  // Returns false only for a request that is not T-Bank's — T-Bank repeats a notification until it gets "OK".
  async tbankNotify(n: any): Promise<boolean> {
    if (!this.tbank.verify(n)) {
      this.logger.warn(`T-Bank notification refused (bad terminal or token): order ${n?.OrderId}, status ${n?.Status}`);
      return false;
    }
    this.logger.log(`T-Bank notification: order ${n.OrderId}, payment ${n.PaymentId}, status ${n.Status}`);
    const pay = n.PaymentId != null ? await this.prisma.payment.findUnique({ where: { paymentId: String(n.PaymentId) } }) : null;
    if (!pay || pay.orderId !== String(n.OrderId)) {
      this.logger.warn(`T-Bank notification for an unknown payment: order ${n.OrderId}, payment ${n.PaymentId}`);
      return true;
    }
    const status = String(n.Status || '');
    const kop = Math.round(Number(n.Amount) || 0);
    const events = [...((pay.events as any[]) || []), { status, amount: kop, errorCode: n.ErrorCode ?? null, at: new Date().toISOString() }].slice(-50);
    if (!PAY_STATUS[status] || pay.status === status) {
      await this.prisma.payment.update({ where: { id: pay.id }, data: { events } }); // logged, nothing new for the managers
      return true;
    }
    // only one of two simultaneous identical notifications gets through (T-Bank may repeat them)
    const moved = await this.prisma.payment.updateMany({
      where: { id: pay.id, status: { not: status } },
      data: { status, events, ...(['CONFIRMED', 'AUTHORIZED'].includes(status) ? { paidAmount: kop } : {}) },
    });
    if (!moved.count || !pay.leadId) return true;

    const rub = (k: number) => `${(k / 100).toLocaleString('ru-RU')} ₽`;
    let state = PAY_STATUS[status];
    if (['CONFIRMED', 'AUTHORIZED'].includes(status) && kop !== pay.amount) state += ` · ⚠️ сумма ${rub(kop)}, ожидалось ${rub(pay.amount)}`;
    else if (status === 'CONFIRMED') state += ` · ${rub(kop)}`;

    const lead = await this.prisma.lead.findUnique({ where: { id: pay.leadId } });
    if (!lead) return true;
    await this.prisma.lead.update({ where: { id: lead.id }, data: { rows: this.withPayRow(lead.rows as any[], state) } });
    await this.refreshPost(lead.id);
    if (status === 'CONFIRMED') await this.ping(lead.type, `💳 <b>Заказ ${pay.orderId} оплачен онлайн</b> — ${rub(kop)}`);
    return true;
  }

  // short separate message (an edited post gives no notification)
  private async ping(type: string, text: string) {
    try {
      const o = await this.notifyOpts(type);
      if (!o.off) await this.tg.send('', text, { ...o, buttons: false });
    } catch (e: any) {
      this.logger.error(`Telegram ping failed — ${e?.message}`);
    }
  }

  // Строки заказа -> цены только из базы (варианты) и таблицы StaticAccessory. Для Долями вариант должен быть в наличии.
  private async priceOrderLines(products: any[], method: string): Promise<PricedLine[]> {
    const ids = [...new Set(products.map(p => String(p?.selectedVariant?.id ?? '')).filter(Boolean))];
    const rows = ids.length
      ? await this.prisma.productVariant.findMany({ where: { id: { in: ids } }, select: { id: true, productId: true, isAvailable: true, product: { select: { categoryId: true, isAvailable: true } }, price: true, simTypes: { select: { id: true, price: true } } } })
      : [];
    const variants = new Map(rows.map(r => [r.id, r]));
    // ready-made accessories (not in the catalog): their prices come from the StaticAccessory table
    const slugs = [...new Set(ids.filter(id => !variants.has(id)).map(staticSlugOf).filter((x): x is string => !!x))];
    const accRows = slugs.length ? await this.prisma.staticAccessory.findMany({ where: { slug: { in: slugs }, isActive: true }, select: { slug: true, price: true } }) : [];
    const statics = new Map(accRows.map(a => [staticVariantId(a.slug), a.price]));
    try {
      return products.map(p => priceLine(p, variants, statics, method === DOLYAMI));
    } catch {
      throw new BadRequestException(method === DOLYAMI ? 'Товар недоступен для оплаты Долями — выберите другой вариант' : 'Некорректный состав заказа');
    }
  }

  // POST /lead/dolyami-quote: итоговая цена «Долями» для товаров (наценки по категориям сайту не отдаются — считаем здесь).
  async quoteDolyami(products: unknown, ip: string) {
    this.limit(`dolyami:${ip}`, 60);
    if (!Array.isArray(products) || products.length < 1 || products.length > 100) throw new BadRequestException('Некорректный состав заказа');
    const cfg = payConfig(await this.settings.get('price', null));
    if (!cfg.dolyamiEnabled) throw new BadRequestException('Оплата Долями сейчас недоступна');
    const lines = await this.priceOrderLines(products, DOLYAMI);
    return { total: expectedGoods(lines, DOLYAMI, cfg) };
  }

  // Заказ с сайта: товары пересчитываются по ценам из базы с наценкой выбранного способа оплаты (payload.payment.method).
  // Клиент не может заплатить меньше: оплачено + промокод должны покрывать стоимость товаров.
  // Услуги и доставка только увеличивают сумму, поэтому на проверку не влияют. Возвращает стоимость товаров или null,
  // если в заказе нет товаров (проверять нечего). Долями: товары обязательны, цена — по категориям, как в quoteDolyami.
  private async verifyOrderTotal(dto: CreateLeadDto, payload: any): Promise<number | null> {
    const products: any[] = Array.isArray(payload.products) ? payload.products : [];
    const cfg = payConfig(await this.settings.get('price', null));
    const method = payKey(payload, cfg);
    const dolyami = method === DOLYAMI;
    if (dolyami && (!cfg.dolyamiEnabled || !products.length)) throw new BadRequestException('Оплата Долями сейчас недоступна');
    if (!products.length) return null;
    const goods = expectedGoods(await this.priceOrderLines(products, method), method, cfg);

    let reductions = 0;
    if (dto.promoCode) {
      const r: any = await this.marketing.checkPromo(dto.promoCode, goods);
      if (r.ok) reductions += r.discount;
    }
    // Долями: покупатель видел цену из quoteDolyami (payment.goodsTotal) — если она с тех пор поменялась, заказ не принимаем
    const shown = payload.payment?.goodsTotal;
    const staleQuote = dolyami && shown !== undefined && shown !== goods;
    if (staleQuote || !coversGoods(dto.totalSum || 0, reductions, goods, dolyami ? 0 : undefined)) {
      this.logger.warn(staleQuote ? `Dolyami quote changed: ${shown} -> ${goods}` : `Order total mismatch: paid ${dto.totalSum} + reductions ${reductions} < goods ${goods}`);
      throw new BadRequestException(`Цены изменились. Актуальная стоимость товаров — ${goods.toLocaleString('ru-RU')} ₽. Обновите корзину и повторите заказ.`);
    }
    payload.verifiedGoods = goods; // для менеджера: стоимость товаров, пересчитанная сервером
    return goods;
  }

  // the group the leads are posted to: TELEGRAM_CHAT_ID, or the chat set in the admin («Заявки в Telegram»)
  private async fromManagersChat(cb: any) {
    const chat = cb?.message?.chat?.id;
    if (chat === undefined || chat === null) return false;
    const n: any = (await this.settings.get('notify')) || {};
    const custom: any = n;
    return [process.env.TELEGRAM_CHAT_ID, custom.chat].filter(Boolean).map(String).includes(String(chat));
  }

  // Чат-консультант: вся переписка сохраняется в заявке (CHAT) и видна в админке.
  // В Telegram уходит один пост — когда посетитель оставил контакт; дальнейшие сообщения дописываются в него без уведомления.
  // Без контакта ответить посетителю некуда, поэтому такие чаты группу не беспокоят.
  async chat(dto: ChatMessageDto, ip: string) {
    this.limit(`chat:${ip}`, 60);
    // 152-ФЗ: контакт принимаем только с согласием на обработку данных
    if (dto.contact && dto.consent !== true) throw new BadRequestException('Нужно согласие на обработку персональных данных');
    return this.inOrder(dto.session, () => this.saveChat(dto, ip));
  }

  // сообщения одного диалога обрабатываем по очереди: иначе параллельные запросы затирают переписку друг друга
  private chatQueue = new Map<string, Promise<unknown>>();
  private inOrder<T>(session: string, job: () => Promise<T>): Promise<T> {
    const run = (this.chatQueue.get(session) || Promise.resolve()).then(job);
    const tail = run.catch(() => undefined);
    this.chatQueue.set(session, tail);
    tail.then(() => { if (this.chatQueue.get(session) === tail) this.chatQueue.delete(session); });
    return run;
  }

  private async saveChat(dto: ChatMessageDto, ip: string) {
    const entry = { role: dto.role, text: dto.text, at: new Date().toISOString() };
    const name = dto.name?.trim() || '';
    const visitor = this.visitorRows(dto);

    let lead = await this.prisma.lead.findUnique({ where: { chatSession: dto.session } });
    if (!lead) {
      const rows = [
        ...(name ? [{ k: 'Имя', v: name }] : []),
        ...(dto.contact ? [{ k: 'Контакт', v: dto.contact }] : []),
        ...visitor,
        { k: dto.role === 'user' ? 'Сообщение' : 'Ответ бота', v: dto.text },
        ...(dto.escalate ? [{ k: 'Статус', v: '❗ Бот не знает ответа — нужен менеджер' }] : []),
      ];
      try {
        lead = await this.prisma.lead.create({
          data: {
            type: 'CHAT', name: name || null, phone: this.phoneOf(dto.contact), source: dto.page || null, consent: dto.consent === true,
            chatSession: dto.session, rows: rows as any, payload: { messages: [entry] } as any, ip,
          },
        });
        if (dto.contact) await this.dispatch(lead.id);
        return { ok: true };
      } catch (e: any) {
        // two first messages of one session raced (another server process created the lead) — append to it
        if (e?.code !== 'P2002') throw e;
        lead = await this.prisma.lead.findUnique({ where: { chatSession: dto.session } });
        if (!lead) throw e;
      }
    }

    const hadContact = (lead.rows as any[]).some(r => r.k === 'Контакт');
    const payload: any = lead.payload || {};
    const messages = [...(payload.messages || []), entry].slice(-200);
    const data: any = { payload: { ...payload, messages } };
    if (dto.contact || name) {
      // the visitor left (or corrected) a contact: the card in the DB gets the full picture for the managers
      const keep = (lead.rows as any[]).filter(r => !['Имя', 'Контакт', ...visitor.map(v => v.k)].includes(r.k));
      const contact = dto.contact || (lead.rows as any[]).find(r => r.k === 'Контакт')?.v;
      data.rows = [...(name ? [{ k: 'Имя', v: name }] : []), ...(contact ? [{ k: 'Контакт', v: contact }] : []), ...visitor, ...keep];
      if (name) data.name = name;
      const phone = this.phoneOf(dto.contact);
      if (phone) data.phone = phone;
      if (dto.consent === true) data.consent = true;
    }
    if (dto.escalate) data.managerNote = 'Нужен менеджер';
    await this.prisma.lead.update({ where: { id: lead.id }, data });

    if (!hadContact && !dto.contact) return { ok: true };
    // поста ещё нет (или он без контакта) — отправляем новый, с уведомлением; иначе дописываем в существующий
    if (!hadContact || !lead.tgMessageId) await this.dispatch(lead.id);
    else await this.refreshPost(lead.id);
    return { ok: true };
  }

  private async refreshPost(id: string) {
    try {
      const lead = await this.prisma.lead.findUnique({ where: { id } }); // свежий статус: заявку могли уже взять в работу
      if (!lead) return;
      const o = await this.notifyOpts(lead.type);
      if (!lead?.tgMessageId || o.off) return;
      await this.tg.edit(lead.id, lead.tgMessageId, this.leadText(lead), o, { status: lead.status, takenBy: lead.takenBy });
    } catch (e) {
      this.logger.error(`Lead ${id}: Telegram edit failed — ${e?.message}`);
    }
  }

  private leadText(lead: any) {
    if (lead.type === 'CHAT') return this.tg.buildChatText(lead.rows as any, lead.payload?.messages || [], { id: lead.id });
    return this.tg.buildText(lead.type, lead.rows as any, { totalSum: lead.totalSum, id: lead.id, number: lead.type === 'ORDER' ? `WS-${1000 + lead.number}` : undefined });
  }

  // what the manager sees about the visitor besides what he typed: the page, where he came from, the device and the cart
  private visitorRows(dto: ChatMessageDto): { k: string; v: string }[] {
    const rows: { k: string; v: string }[] = [{ k: 'Страница', v: [dto.page || '—', dto.pageTitle ? `(${dto.pageTitle})` : ''].filter(Boolean).join(' ') }];
    if (dto.referrer) rows.push({ k: 'Откуда пришёл', v: dto.referrer });
    if (dto.device) rows.push({ k: 'Устройство', v: dto.device });
    const cart = (dto.cart || []).filter(l => l?.title);
    if (cart.length) {
      const sum = cart.reduce((a, l) => a + (l.price || 0) * (l.count || 1), 0);
      rows.push({ k: 'Корзина', v: cart.map(l => `${l.title}${l.label ? ` · ${l.label}` : ''}${l.count && l.count > 1 ? ` × ${l.count}` : ''}${l.price ? ` — ${l.price.toLocaleString('ru-RU')} ₽` : ''}`).join('\n') + (sum ? `\nИтого по корзине: ${sum.toLocaleString('ru-RU')} ₽ (наличными)` : '') });
    }
    if (dto.promoCode) rows.push({ k: 'Промокод в корзине', v: dto.promoCode });
    return rows;
  }

  // a contact that is a phone number (not a Telegram nick) also goes to the lead's phone field
  private phoneOf(contact?: string): string | null {
    const d = String(contact || '').replace(/\D/g, '');
    return d.length >= 10 ? contact!.trim() : null;
  }

  // настройки «Заявки в Telegram» из админки: свой токен/чат, какие события слать, кнопки
  private async notifyOpts(type: string) {
    const n: any = (await this.settings.get('notify')) || {};
    const tg: any = n;
    const evKey: Record<string, string> = { ORDER: 'order', REPAIR: 'repair', SPECIAL: 'special', TRADE: 'trade', QUICK: 'quick', QA: 'qa', CHAT: 'chat' };
    const off = n.ev && evKey[type] && n.ev[evKey[type]] === false;
    return { off, token: tg.token || undefined, chat: tg.chat || undefined, buttons: n.buttons !== false };
  }

  // журнал на странице «Заявки в Telegram»
  private async logNotify(s: string) {
    try {
      const n: any = (await this.settings.get('notify')) || {};
      const t = new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      await this.settings.set('notify', { ...n, log: [{ t, s }, ...(n.log || [])].slice(0, 30) });
    } catch { /* журнал не должен ломать заявку */ }
  }

  async dispatch(id: string): Promise<{ ok: boolean; error?: string }> {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new NotFoundException();
    if (this.sending.has(id)) return { ok: false, error: 'Уже отправляется' };
    this.sending.add(id);
    try {
      const o = await this.notifyOpts(lead.type);
      if (o.off) {
        await this.prisma.lead.update({ where: { id }, data: { tgStatus: 'PENDING', tgError: 'Отправка отключена в настройках' } });
        return { ok: false, error: 'Отправка отключена в настройках' };
      }
      const text = this.leadText(lead);
      const msg = await this.tg.send(lead.id, text, o);
      await this.prisma.lead.update({ where: { id }, data: { tgStatus: 'SENT', tgMessageId: msg.message_id, tgSentAt: new Date(), tgError: null } });
      this.logNotify(`${lead.type} ${lead.id.slice(0, 6)}: отправлено`);
      return { ok: true };
    } catch (e) {
      const error = String(e?.message || e);
      this.logger.error(`Lead ${id}: Telegram failed — ${error}`);
      await this.prisma.lead.update({ where: { id }, data: { tgStatus: 'FAILED', tgError: error.slice(0, 500) } });
      this.logNotify(`${lead.type} ${lead.id.slice(0, 6)}: ошибка — ${error.slice(0, 120)}`);
      return { ok: false, error };
    } finally {
      this.sending.delete(id);
    }
  }

  async findAll(page = 1, limit = 30, type?: string, status?: string) {
    const where: any = {};
    if (type) where.type = type;
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      this.prisma.lead.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.lead.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  async findOne(id: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) throw new NotFoundException('Заявка не найдена');
    return lead;
  }

  async updateStatus(id: string, dto: UpdateLeadStatusDto) {
    await this.findOne(id);
    return this.prisma.lead.update({ where: { id }, data: { status: dto.status as any, managerNote: dto.managerNote } });
  }

  async resend(id: string) {
    await this.dispatch(id);
    return this.findOne(id);
  }

  // кнопка «Взял в работу» в Telegram
  async handleCallback(cb: any) {
    const [, action, id] = String(cb?.data || '').split(':');
    if (action !== 'take' || !id) return this.tg.answer(cb.id, '');
    // the button only exists in the managers' group: a callback that claims to come from any other chat is ignored
    // (the bot would otherwise edit whatever message of whatever chat the request names)
    if (!(await this.fromManagersChat(cb))) {
      this.logger.warn('Telegram callback from an unknown chat ignored');
      return this.tg.answer(cb.id, 'Нет доступа');
    }
    const who = cb.from?.username ? `@${cb.from.username}` : [cb.from?.first_name, cb.from?.last_name].filter(Boolean).join(' ') || 'менеджер';
    const lead = await this.prisma.lead.findUnique({ where: { id } });
    if (!lead) return this.tg.answer(cb.id, 'Заявка не найдена');
    if (lead.status !== 'NEW') return this.tg.answer(cb.id, `Уже в работе: ${lead.takenBy || '—'}`);
    await this.prisma.lead.update({ where: { id }, data: { status: 'IN_WORK', takenBy: who } });
    await this.tg.answer(cb.id, 'Заявка ваша ✅');
    if (cb.message) await this.tg.markTaken(cb.message.message_id, cb.message.chat.id, who);
  }
}
