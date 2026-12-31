"use client"
import Link from 'next/link'
import React, { useState } from 'react'
import { skyline } from '@/lib/skyline'
import { formatRub, payMethod, payPrice, halvaMonthly } from '@/lib/pricing'
import usePayConfig from '@/lib/use-pay-config'
import { HOURS_INLINE } from '@/lib/site-hours'

const MAPURL = 'https://yandex.ru/maps/2/saint-petersburg/?pt=30.391443,59.861169&z=17&l=map'

const svg = (d, size = 22, sw = 1.7) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

// Icons, same paths as v2.html
const IC = {
    courier: svg(<><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></>),
    express: svg(<path d="M13 3L5 13h6l-1 8 8-10h-6z" />),
    pickup: svg(<path d="M4 10l1.5-5h13L20 10M4 10v10h16V10M4 10h16M9 20v-5h6v5" />),
    box: svg(<><path d="M21 8l-9-5-9 5 9 5 9-5z" /><path d="M3 8v8l9 5 9-5V8M12 13v8" /></>),
    mail: svg(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>),
    cash: svg(<><rect x="2.5" y="6" width="19" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v5M18 9.5v5" /></>),
    card: svg(<><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>),
    qr: svg(<><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 14h2v2M20 14v2M14 20h2M18 18h2v2" /></>),
    split: svg(<><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17M3.5 12h17" /></>),
    dolyami: svg(<><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M7 14h2M11 14h2M15 14h2M3 10h18" /></>),
    halva: svg(<><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3" /></>),
}

const PIN = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></svg>
)

const WAYS = [
    { k: 'courier', t: 'Курьер по Санкт-Петербургу', s: 'В день заказа · от 690 ₽', d: ['Привезём в течение дня или к удобному времени.', 'Перед оплатой можно осмотреть и проверить технику.', 'Оплата при получении: наличными, картой или по QR-коду.'] },
    { k: 'pickup', t: 'Самовывоз', s: 'Бесплатно · из магазина', d: ['Санкт-Петербург, Бухарестская 94к1, м. Проспект Славы.', 'Отложим товар после подтверждения заказа — заберёте, когда удобно.', `Часы работы: ${HOURS_INLINE}.`], map: true },
    { k: 'box', t: 'СДЭК', s: 'По России · по тарифу СДЭК', d: ['Отправляем в день заказа, если товар в наличии.', 'Трек-номер для отслеживания и страховка по желанию.', 'Доставка оплачивается отдельно по тарифу службы.'] },
    { k: 'mail', t: 'Почта России', s: 'По России · по тарифу Почты', d: ['Отправка после подтверждения заказа.', 'Трек-номер для отслеживания посылки.'] },
    { k: 'box', t: 'Boxberry и транспортные компании', s: 'По России · по тарифу службы', d: ['Подберём удобный пункт выдачи или ТК для вашего города.'] },
]


const payListFor = (cfg) => {
    const on = new Set(cfg.map(m => m.k))
    const pct = (k) => payMethod(k).m
    return [
        ['cash', 'Наличными', 'Без доплаты'],
        ['card', 'Картой', `Онлайн на сайте, при получении или в магазине · +${pct('card')}%`],
        ['qr', 'СБП / QR-код', `Перевод через приложение банка · +${pct('qr')}%`],
        ['halva', 'Халва 0-0-36', 'Рассрочка до 36 месяцев, 0 ₽ взнос'],
        ['split', 'Яндекс Сплит', `Оплата частями · по цене оплаты картой, +${pct('split')}%`],
        ['dolyami', 'Долями', '4 платежа раз в 2 недели, оформление онлайн · итоговая цена — на странице товара'],
    ].filter(x => on.has(x[0]))
}

const rub = formatRub

const STEPS = [
    { n: 1, t: 'Оформите заказ', d: 'Имя, телефон и способ получения — больше ничего не нужно', ic: <><path d="M5 7h14l-1.5 12h-11z" /><path d="M9 7a3 3 0 0 1 6 0" /></> },
    { n: 2, t: 'Менеджер перезвонит', d: 'Подтвердим наличие, время и адрес доставки', ic: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z" /> },
    { n: 3, t: 'Проверьте и получите', d: 'Осмотрите технику при получении и оплатите удобным способом', ic: <><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></> },
]

const Main = ({ express = null }) => {
    const payCfg = usePayConfig() // markups from the admin
    const PAYS = payListFor(payCfg)
    const [open, setOpen] = useState(0) // courier is expanded by default, as in v2.html
    // express delivery sits after the courier and only when the admin has it switched on (see lib/delivery-express.js)
    const ways = express ? [WAYS[0], express, ...WAYS.slice(1)] : WAYS

    return (
        <div className="wrap page-body" style={{ gap: 24, paddingTop: 24 }}>
            <div className="crumbs crumbs-l">
                <Link href="/" style={{ color: 'var(--ink)' }}>Главная</Link>
                <span>/</span>
                <span>Доставка и оплата</span>
            </div>

            <section className="spb-hero spb-hero-w">
                <div className="spb-copy">
                    <span className="eyebrow" style={{ color: 'var(--sky)' }}>Санкт-Петербург</span>
                    <h1>Доставка <br />и оплата</h1>
                    <p>Привезём по Петербургу в день заказа, отправим в любой город России или будем ожидать вас у нас в магазине.</p>
                    <div className="spb-chips">
                        <span>{IC.courier}Сегодня по Санкт-Петербургу</span>
                        <span>{IC.pickup}Самовывоз</span>
                        <span>{IC.box}Вся Россия</span>
                    </div>
                </div>
                <div className="spb-art" dangerouslySetInnerHTML={{ __html: skyline({ sky: 1 }) }} />
            </section>

            <div className="dp-grid">
                <section className="dp-card">
                    <h2>Доставка</h2>
                    <div className="acc">
                        {ways.map((w, i) => {
                            const on = open === i
                            return (
                                <div key={i} className={`acc-i${on ? ' open' : ''}`}>
                                    <button className="acc-h" onClick={() => setOpen(on ? -1 : i)} aria-expanded={on} aria-controls={`dlv-${i}`} type="button">
                                        <span className="acc-ic">{IC[w.k]}</span>
                                        <span className="acc-t"><b>{w.t}</b><small>{w.s}</small></span>
                                        <svg className="acc-ch" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                                    </button>
                                    <div className="acc-b" id={`dlv-${i}`} hidden={!on}>
                                        <ul>{w.d.map((x, j) => <li key={j}>{x}</li>)}</ul>
                                        {w.map && <a className="addr-link dark" href={MAPURL} target="_blank" rel="noopener noreferrer">{PIN}Открыть на карте</a>}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </section>

                <section className="dp-card">
                    <h2>Оплата</h2>
                    <p className="dp-note">Цены в каталоге указаны за оплату наличными. При оплате картой или по QR-коду стоимость пересчитывается — итог видно при оформлении заказа. Самовывоз всегда бесплатный.</p>
                    <div className="pays">
                        {PAYS.map(([k, t, s]) => (
                            <div className="pay-i" key={k}>
                                <span className="pay-ic">{IC[k]}</span>
                                <span><b>{t}</b><small>{s}</small></span>
                            </div>
                        ))}
                    </div>
                    <div className="dp-ex">
                        <span>Пример: товар за 10 000 ₽</span>
                        <span>
                            наличными <b>10 000 ₽</b> · QR <b>{rub(payPrice(10000, 'qr'))}</b> · картой <b>{rub(payPrice(10000, 'card'))}</b> · Халва <b>{rub(halvaMonthly(10000))} × 36</b> (платёжи округлены вверх, цена — как картой, {rub(payPrice(10000, 'halva'))}) · Сплит <b>{rub(payPrice(10000, 'split'))}</b>
                        </span>
                    </div>
                </section>
            </div>

            <section className="section" style={{ gap: 24, marginTop: 48 }}>
                <div className="sec-head">
                    <div>
                        <span className="eyebrow">Как это работает</span>
                        <h2>От заказа до получения</h2>
                    </div>
                </div>
                <ol className="flow">
                    {STEPS.map((s, i) => (
                        <li key={s.n} className={i === STEPS.length - 1 ? 'flow-last' : undefined}>
                            <span className="flow-top">
                                <span className="flow-ic">{svg(s.ic, 26, 1.8)}</span>
                                <span className="flow-n">Шаг {s.n}</span>
                            </span>
                            <b>{s.t}</b>
                            <span className="flow-d">{s.d}</span>
                        </li>
                    ))}
                </ol>
            </section>

            <div className="dlv-cta" style={{ marginTop: 24 }}>
                <div>
                    <b>Остались вопросы по доставке?</b>
                    <span>Позвоните или напишите — рассчитаем срок и стоимость для вашего адреса.</span>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Link href="/catalog" className="btn btn-white">Выбрать технику</Link>
                    <a className="btn btn-ghost" href="https://t.me/whalestoreru" target="_blank" rel="noopener noreferrer">Написать в Telegram</a>
                </div>
            </div>
        </div>
    )
}

export default Main
