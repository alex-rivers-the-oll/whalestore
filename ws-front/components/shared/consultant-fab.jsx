"use client"
import React, { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { usePathname } from 'next/navigation'
import { axiosClient } from '@/http/axios'
import { reachMetrikaGoal } from "@/components/helpers/metrika"
import ConsentBox from '@/components/shared/consent-box'
import { useProductStore } from '@/components/store/use-product'
import { usePromoStore } from '@/components/store/use-promo'
import { linePrice, lineLabel } from '@/lib/cart-utils'
import { cleanTitle } from '@/lib/titles'

const TG = 'https://t.me/whalestoreru'
const PHONE = '+7 (967) 536-89-03'

// Ready answers (ported from v2.html localAnswer). The first matching rule wins.
const RULES = [
    { re: /менеджер|человек|оператор|позвон/, manager: true },
    { re: /халв|рассроч|кредит|в месяц/, a: 'Рассрочка Халва 0-0-36: без первого взноса, на срок до 36 месяцев. Цена в рассрочку — как при оплате картой (цена наличными +15%), её делим на 36: телефон за 36 000 ₽ наличными в рассрочку стоит 41 400 ₽, это 1 150 ₽ в месяц. Оформить можно при заказе или в магазине.' },
    { re: /трейд|обмен|выкуп|сда[тю]|сколько дадут|оцен|прода/, a: 'Принимаем технику в трейд-ин: оценим ваше устройство в магазине и зачтём его стоимость в покупку новой — останется доплатить разницу. Точную сумму назовёт менеджер после проверки.', link: ['Оценить в трейд-ин', '/trade-in'] },
    { re: /достав|самовывоз|адрес|где вы|метро|приех/, a: points => {
        const stores = points.filter(p => p.active).map(p => p.address + ' (м. ' + p.metro + ', ' + p.hours + ')')
        const pickup = stores.length ? 'Бесплатный самовывоз — ' + stores.join(' или ') + '.' : 'Самовывоз временно недоступен.'
        return pickup + ' Курьер по Санкт-Петербургу — от 690 ₽. В другие города отправляем СДЭК или Почтой России по тарифу службы.'
    }, link: ['Доставка и оплата', '/delivery'] },
    { re: /оплат|налич|карт|qr|сбп|наценк/, a: 'Цены на сайте указаны за оплату наличными. Оплата по QR-коду (СБП) — +12%, банковской картой — +15%, рассрочка Халва 0-0-36 — по цене +15% на 36 месяцев.' },
    { re: /гарант|сервис|оригинал/, a: 'Продаём только оригинальную технику, каждое устройство проверяем и даём гарантию: 1 год на технику, 1 месяц на аксессуары. Есть собственный сервисный центр.', link: ['Гарантия', '/warranty'] },
    { re: /ремонт|замен[аи]|экран|аккумулятор|разбил/, a: 'Ремонтируем Apple, Samsung, Xiaomi и другие бренды в нашем сервисном центре. Выберите устройство и поломку — покажем ориентир по цене и запишем на удобное время.', link: ['Записаться на ремонт', '/repair'] },
    { re: /18 ?pro|айфон 18|iphone 18/, a: 'iPhone 18 Pro уже в каталоге: смотрите память, цвета и цену в карточке. В рассрочку Халва 0-0-36 платёж в месяц указан под ценой.', link: ['Открыть iPhone 18 Pro', '/product/apple-iphone-18-pro'] },
    { re: /подобр|выбр|посовет|какой|бюджет/, a: 'С радостью подберём! Укажите бюджет и что важнее — камера, батарея, экран или компактность: покажем всё, что в него помещается.', link: ['Подбор по бюджету', '/picker'] },
]

const QR = ['Подобрать смартфон', 'Что есть по iPhone 18 Pro?', 'Как работает Халва 0-0-36?', 'Сколько дадут за мой телефон?', 'Доставка и самовывоз', 'Позвать менеджера']

// every visitor message and every bot answer is saved by ws-b; the managers' Telegram group gets one post per chat, once the visitor leaves a contact
const sessionId = () => {
    try {
        let id = sessionStorage.getItem('chat-session')
        if (!id) { id = (crypto.randomUUID?.() || String(Date.now()) + Math.random().toString(36).slice(2)); sessionStorage.setItem('chat-session', id) }
        return id
    } catch { return 'anon-' + Date.now() }
}
// what the managers see next to the messages (there is no personal account): the page, where the visitor came from, the device, the cart
const visitorContext = () => {
    let cart = []
    try {
        cart = useProductStore.getState().selectedProducts.slice(0, 20).map(l => ({ title: cleanTitle(l.product?.title || ''), label: lineLabel(l), price: Math.round(linePrice(l)), count: l.count || 1 })).filter(l => l.title)
    } catch { /* an unreadable cart is simply not sent */ }
    let referrer
    try { const r = new URL(document.referrer); if (r.host !== window.location.host) referrer = r.host } catch { /* no referrer */ }
    return {
        pageTitle: document.title?.slice(0, 200) || undefined,
        referrer,
        device: window.innerWidth <= 640 ? 'телефон' : 'компьютер',
        cart: cart.length ? cart : undefined,
        promoCode: usePromoStore.getState().applied?.code || undefined,
    }
}
// one request at a time: the transcript keeps the order of the messages
let queue = Promise.resolve()
const track = (role, text, extra = {}) => {
    const body = { session: sessionId(), role, text, page: window.location.pathname + window.location.search, ...visitorContext(), ...extra }
    queue = queue.then(() => axiosClient.post('/lead/chat', body)).catch(() => { })
}

const norm = (s) => s.toLowerCase().replace(/ё/g, 'е')

import { useStores } from '@/components/shared/stores-provider'

export default function ConsultantFab() {
    const { points } = useStores()
    const pathname = usePathname()
    const [fab, setFab] = useState(true)       // floating button visible
    const [open, setOpen] = useState(false)
    const [log, setLog] = useState([])         // { id, who: 'bot'|'me', text, link?, quick?, contact? }
    const [text, setText] = useState('')
    const [contact, setContact] = useState('') // phone/telegram of the visitor
    const [ownName, setOwnName] = useState('')
    const [agree, setAgree] = useState(false)
    const [pending, setPending] = useState([]) // questions waiting for a contact
    const logRef = useRef(null)
    const greeted = useRef(false)
    const seq = useRef(0)

    const push = (m) => setLog(l => [...l, { id: ++seq.current, ...m }])
    useEffect(() => { if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight }, [log, open])
    useEffect(() => {
        if (!open) return
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [open])

    const openChat = () => {
        setOpen(true)
        if (!greeted.current) {
            greeted.current = true
            push({ who: 'bot', text: 'Здравствуйте! Я консультант Whale Store. Помогу выбрать технику, расскажу про рассрочку Халва 0-0-36, трейд-ин, доставку и гарантию. Что вас интересует?' })
            push({ who: 'bot', quick: QR })
        }
    }

    // visitor left a contact → managers get it in the same Telegram thread
    const sendContact = (who, name = ownName) => {
        track('user', 'Оставил контакт для ответа', { contact: who, name: name || undefined, consent: true })
        reachMetrikaGoal('chat_request_success')
        setPending([])
        const a = `Передали менеджеру — ответим в рабочее время. Если срочно, позвоните ${PHONE} или напишите в Telegram.`
        push({ who: 'bot', text: a, link: ['Написать в Telegram', TG, true] })
        track('bot', a)
    }

    const askManager = () => {
        if (contact) { sendContact(contact); return }
        const a = 'Передам вопрос менеджеру. Оставьте телефон или Telegram — по нему мы вам ответим.'
        push({ who: 'bot', text: a, contact: true })
        track('bot', a)
    }

    const ask = (q) => {
        const t = norm(q)
        push({ who: 'me', text: q })
        const rule = RULES.find(r => r.re.test(t))
        if (rule?.manager) { track('user', q, { escalate: true }); askManager(); return }
        if (rule) {
            track('user', q)
            const answer = typeof rule.a === 'function' ? rule.a(points) : rule.a
            setTimeout(() => { push({ who: 'bot', text: answer, link: rule.link }); track('bot', answer) }, 350)
            return
        }
        // not in the ready answers → managers
        track('user', q, { escalate: true })
        setPending(p => [...p, q])
        askManager()
    }

    const submitContact = (e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        const v = fd.get('c')?.toString().trim()
        const nm = fd.get('n')?.toString().trim() || ''
        if (!v || v.length < 4) { toast.error('Укажите телефон или Telegram'); return }
        if (!agree) { toast.error('Нужно согласие на обработку персональных данных'); return }
        setContact(v)
        setOwnName(nm)
        push({ who: 'me', text: nm ? `${nm}, ${v}` : v })
        sendContact(v, nm)
    }

    const onSubmit = (e) => {
        e.preventDefault()
        const v = text.trim()
        if (!v) return
        setText('')
        ask(v)
    }

    return (
        <>
            {fab && !open && !pathname?.startsWith('/checkout') && (
                <div className="chat-wrap" id="chatWrap" data-hide-mobile={/^\/(product|cart|catalog|compare|favorites|accessories)(\/|$)/.test(pathname || '') ? '' : undefined}>
                    <button type="button" className="chat-fab" id="chatFab" aria-label="Открыть чат с консультантом" onClick={openChat}>
                        <span className="av">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8M8 13h5" /></svg>
                        </span>
                        <span className="t">Онлайн-консультант</span>
                    </button>
                    <button type="button" className="fab-x" id="fabHide" aria-label="Убрать кнопку консультанта" onClick={() => {
                        setFab(false)
                        toast('Консультант скрыт', { action: { label: 'Показать', onClick: () => setFab(true) } })
                    }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                </div>
            )}

            {open && (
                <section className="chat" id="chat" aria-label="Чат с консультантом">
                    <div className="chat-h">
                        <span className="av">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8M8 13h5" /></svg>
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <b style={{ display: 'block' }}>Консультант Whale Store</b>
                            <small><i></i>Онлайн · ответит сразу</small>
                        </div>
                        <button type="button" className="chat-x" id="chatClose" aria-label="Закрыть чат" onClick={() => setOpen(false)}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
                        </button>
                    </div>
                    <div className="chat-msg">
                        <small>Удобнее в мессенджере?</small>
                        <div className="msg-l"><a className="msg tg" href={TG} target="_blank" rel="noopener noreferrer">Telegram</a></div>
                    </div>
                    <div className="chat-log" ref={logRef} aria-live="polite">
                        {log.map(m => {
                            if (m.quick) {
                                return (
                                    <div className="qr" key={m.id}>
                                        {m.quick.map(q => (
                                            <button key={q} type="button" onClick={() => { setLog(l => l.filter(x => x.id !== m.id)); ask(q) }}>{q}</button>
                                        ))}
                                    </div>
                                )
                            }
                            return (
                                <React.Fragment key={m.id}>
                                    <div className={`msg ${m.who}`}>{m.text}</div>
                                    {m.link && (
                                        <div className="qr">
                                            {m.link[2]
                                                ? <a href={m.link[1]} target="_blank" rel="noopener noreferrer"><button type="button">{m.link[0]}</button></a>
                                                : <a href={m.link[1]} onClick={() => setOpen(false)}><button type="button">{m.link[0]}</button></a>}
                                        </div>
                                    )}
                                    {m.contact && !contact && (
                                        <form className="chat-f cf-contact" onSubmit={submitContact}>
                                            <input name="n" autoComplete="given-name" placeholder="Как вас зовут (по желанию)" aria-label="Имя" />
                                            <input name="c" autoComplete="tel" placeholder="+7… или @telegram" aria-label="Телефон или Telegram" required />
                                            <ConsentBox id="chat-consent" checked={agree} onChange={setAgree} />
                                            <button type="submit" aria-label="Отправить менеджеру" className="cf-send">
                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                                                <span>Отправить менеджеру</span>
                                            </button>
                                        </form>
                                    )}
                                </React.Fragment>
                            )
                        })}
                                    </div>
                    <form className="chat-f" onSubmit={onSubmit}>
                        <label htmlFor="chatIn" style={{ position: 'absolute', left: -9999 }}>Сообщение</label>
                        <input id="chatIn" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} placeholder="Спросите о товаре, рассрочке, трейд-ине…" />
                        <button type="submit" aria-label="Отправить">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                        </button>
                    </form>
                    <div className="chat-note">Отвечаем сразу на частые вопросы. Остальное передадим менеджеру.</div>
                </section>
            )}
        </>
    )
}
