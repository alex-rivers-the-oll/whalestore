"use client"
import React, { useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Phone, Send, Snowflake } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useSidebar } from '../store/use-sidebar'
import { useProductStore } from '../store/use-product'
import { useCompareStore } from '../store/use-compare'
import { useFavoritesStore } from '../store/use-favorites'
import { HOURS_TEXT } from '@/lib/site-hours'
import { TELEGRAM_CONTACT_URL } from '@/lib/site-links'
import useSections from '@/lib/use-sections'
import { sectionName, sectionHidden } from '@/lib/sections'

import './holiday-hours.css'

const holidayEnd = Date.parse('2027-01-02T00:00:00+03:00')

function subscribeToHolidayEnd(onChange) {
    const remaining = holidayEnd - Date.now()
    if (remaining <= 0) return
    const timer = setTimeout(onChange, remaining)
    return () => clearTimeout(timer)
}

function observeHolidayHeight(banner) {
    const style = banner.parentElement.style
    const update = () => style.setProperty('--holiday-height', banner.getBoundingClientRect().height + 'px')
    update()
    const observer = new ResizeObserver(update)
    observer.observe(banner)
    return () => {
        observer.disconnect()
        style.removeProperty('--holiday-height')
    }
}

const Header = () => {
    const holiday = useSyncExternalStore(subscribeToHolidayEnd, () => Date.now() < holidayEnd, () => false)
    const { totalCount } = useProductStore()
    const cmpCount = useCompareStore(s => s.items.length)
    const favCount = useFavoritesStore(s => s.items.length)
    const [mounted, setMounted] = useState(false)
    React.useEffect(() => setMounted(true), [])
    const { setOpen, open } = useSidebar()
    const sections = useSections() // names / hidden sections set in the admin
    const [searchOpen, setSearchOpen] = useState(false)
    const [q, setQ] = useState('')
    const router = useRouter()
    // search (typed or picked from the suggestions): fill the input, close the bar, show results in the catalog
    const runSearch = (val) => {
        const v = (val || '').trim()
        if (!v) return
        setQ(v)
        setSearchOpen(false)
        router.push(`/catalog?q=${encodeURIComponent(v)}`)
    }

    return (
        <>
            {holiday && (
                <aside ref={observeHolidayHeight} className="ws-holiday">
                    <strong><Snowflake size={19} aria-hidden="true" />Режим работы в праздники</strong>
                    <span>31 декабря <b>10:00–16:00</b></span>
                    <span>1 января <b>выходной</b></span>
                    <span>Со 2 января — по обычному графику</span>
                </aside>
            )}
            <div className="topinfo">
                <div className="wrap">
                    <span style={{ display: 'flex', gap: '6px 24px', flexWrap: 'wrap' }}>
                    <Link className="addr-link" href="https://yandex.ru/maps/2/saint-petersburg/?pt=30.391443,59.861169&z=17&l=map" target="_blank" rel="noopener" title="Открыть на карте">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></svg>
                        Санкт-Петербург · Бухарестская 94к1 · м. Проспект Славы
                    </Link>
                    {!holiday && <span className="top-hours">{HOURS_TEXT}</span>}
                    </span>
                    <span style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
                        <span>Купите сейчас — платите потом · Халва 0-0-36</span>
                        <Link className="top-link" href="/delivery">Доставка по СПб и России</Link>
                    </span>
                </div>
            </div>

            <header className="site">
                <div className="wrap">
                    <button className="icon-btn burger" aria-label="Меню" onClick={() => setOpen(!open)}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                    </button>

                    <Link href="/" className="logo" aria-label="Вэйлстор, на главную">
                        {/* the client's logo on a white rounded plate (public/logo-4.png) */}
                        <Image src="/logo-4.png" alt="Вэйлстор" width={142} height={40} priority className="logo-img" />
                    </Link>

                    <nav className="nav" aria-label="Основное">
                        <Link href="/catalog" passHref legacyBehavior><button>Каталог</button></Link>
                        {!sectionHidden(sections, 'aksessuary') && <Link href="/accessories" passHref legacyBehavior><button>{sectionName(sections, 'aksessuary', 'Аксессуары')}</button></Link>}
                        <Link href="/promo" passHref legacyBehavior><button>Акции</button></Link>
                        <Link href="/delivery" passHref legacyBehavior><button>Доставка</button></Link>
                        <Link href="/warranty" passHref legacyBehavior><button>Гарантия</button></Link>
                        <Link href="/repair" passHref legacyBehavior><button>Сервис</button></Link>
                        {!sectionHidden(sections, 'bu') && <Link href="/catalog/bu" passHref legacyBehavior><button>{sectionName(sections, 'bu', 'Б/У техника')}</button></Link>}
                        <span style={{ display: 'flex', gap: '8px' }}>
                            <Link href="/trade-in"><button className="pill-acc" type="button">Трейд-ин</button></Link>
                        </span>
                    </nav>

                    <div className="hdr-actions" style={{ marginLeft: 'auto' }}>
                        <a className="icon-btn hdr-contact" href="tel:+79675368903" aria-label="Позвонить в магазин">
                            <Phone size={18} strokeWidth={1.8} aria-hidden="true" />
                        </a>
                        <a className="icon-btn hdr-contact" href={TELEGRAM_CONTACT_URL} target="_blank" rel="noopener" aria-label="Написать магазину в Telegram">
                            <Send size={18} strokeWidth={1.8} aria-hidden="true" />
                        </a>
                        <button className="icon-btn search-top" aria-label="Поиск" onClick={() => setSearchOpen(!searchOpen)}>
                            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
                        </button>

                        <Link href="/compare" className="icon-btn cmp-top" aria-label="Сравнение">
                            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 20V10M12 20V4M18 20v-7" /></svg>
                            <span className="badge-n" hidden={!mounted || !cmpCount}>{cmpCount}</span>
                        </Link>

                        <Link href="/favorites" className="icon-btn fav-top" aria-label="Избранное">
                            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
                            <span className="badge-n" hidden={!mounted || !favCount}>{favCount}</span>
                        </Link>

                        <Link href="/cart" className="cart-btn" aria-label={`Корзина · ${mounted ? totalCount : 0}`}>
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14l-1.5 12h-11z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
                            <span className="lbl">Корзина</span><span className="cart-dot" aria-hidden="true">·</span><span suppressHydrationWarning>{mounted ? totalCount : 0}</span>
                        </Link>
                    </div>
                </div>

                <div className="searchbar" id="searchbar" hidden={!searchOpen}>
                    <div className="wrap">
                        <form id="searchForm" role="search" onSubmit={(e) => {
                            e.preventDefault();
                            runSearch(q);
                        }}>
                            <label htmlFor="q" className="sr" style={{ position: 'absolute', left: '-9999px' }}>Поиск</label>
                            <input id="q" name="q" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="iPhone 18 Pro, MacBook Pro M5, AirPods…" autoComplete="off" />
                            <button className="btn btn-accent" type="submit">Найти</button>
                        </form>
                        <div className="sugg" id="sugg">
                            <span className="muted">Популярное:</span>
                            {['iPhone 18', '18 Pro', 'AirPods', 'MacBook', 'Watch', 'Dyson', 'PlayStation'].map((t) => (
                                <button key={t} type="button" className="tag" onClick={() => runSearch(t === 'Watch' ? 'Apple Watch' : t === 'PlayStation' ? 'PS5' : t)}>
                                    {t === 'Watch' ? 'Apple Watch' : t === 'PlayStation' ? 'PS5' : t}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </header>
        </>
    )
}

export default Header
