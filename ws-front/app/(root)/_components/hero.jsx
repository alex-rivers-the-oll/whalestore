"use client"
import { useEffect, useState } from 'react'
import Link from 'next/link'
import CustomImage from '@/components/shared/image'
import { NEXT_PUBLIC_URL } from '@/http/axios'
import { cheapestOffer, halvaMonthly } from '@/lib/pricing'
import DolyamiBuyLink from '@/components/shared/dolyami-buy-link'
import { dolyamiCheckoutHref } from '@/lib/dolyami-checkout'
import { heroPhoto } from '@/lib/category-photo'

const INTERVAL = 7000
const fmt = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\u00a0/g, ' ')

// The product flagged «Баннер на главной» in the admin feeds the pill and the showcase card
const describe = (p) => {
    const vs = p.variants || []
    // same cheapest-offer rule as the product cards (price may sit on the SIM-type rows)
    const offer = cheapestOffer(p)
    const price = offer?.price || 0
    const mems = [...new Set(vs.map(v => v.memory?.name).filter(Boolean))]
    const colors = new Set(vs.map(v => v.color?.name).filter(Boolean)).size
    const colorWord = colors === 1 ? 'цвет' : colors < 5 ? 'цвета' : 'цветов'
    const specs = [...mems, colors ? `${colors} ${colorWord}` : null].filter(Boolean).join(' · ')
    return { price, specs, dolyamiHref: offer?.available ? dolyamiCheckoutHref(p, offer.variant, offer.sim) : null }
}

// the first screen shows the carousel (several products, set in «Витрина и порядок») when there is one; otherwise the single «Баннер на главной» product
export default function Hero({ banner, featured, slides = [], auto = true }) {
    const count = slides.length
    const [index, setIndex] = useState(0)
    const [hover, setHover] = useState(false)
    const [stopped, setStopped] = useState(false)
    const [touchX, setTouchX] = useState(null)
    const go = (i) => setIndex(((i % count) + count) % count)
    const playing = auto && !stopped && !hover && count > 1
    useEffect(() => {
        if (!playing) return
        const t = setInterval(() => setIndex(i => (i + 1) % count), INTERVAL)
        return () => clearInterval(t)
    }, [playing, count, index])

    const slide = count ? slides[index % count] : null
    const href = slide ? slide.href : featured?.slug ? `/product/${featured.slug}` : '/catalog?new=1'
    const info = featured ? describe(featured) : null
    const photo = slide ? { path: slide.photo, title: slide.title } : heroPhoto(featured) // the real photo of the product (Burgundy when it has that colour); the drawn phone is only the fallback
    const shown = slide || featured
    const two = (n) => String(n).padStart(2, '0')
    return (
        <section className="hero">
            <div className="wrap hero-in">
                <div className="hero-copy">
                    {shown && (
                        <Link href={href} className="new-pill">
                            <span className="tag">Новинка</span>
                            <span className="np-t">{shown.title} уже в Whale Store</span>
                            <span className="np-a">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                            </span>
                        </Link>
                    )}
                    <div className="hero-hd">
                        <h1 className="hero-h1">Магазин техники Apple и электроники в Санкт-Петербурге</h1>
                        <p className="hero-title">Новая техника —<br />без лишнего риска</p>
                    </div>
                    <p className="lead">Смартфоны, ноутбуки и аудио — проверенные, с гарантией и собственным сервисом. Быстро доставим по Петербургу или ждём вас в магазине.</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                        <Link href="/catalog" className="btn btn-accent">
                            Каталог
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                        </Link>
                        <Link href="/trade-in" className="btn btn-ghost">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h13l-3-3M20 15H7l3 3" /></svg>
                            Трейд-ин
                        </Link>
                    </div>
                    <button className="hero-pk" onClick={() => document.getElementById('picker')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                        Не знаете, что выбрать? <b>Подберём под ваш бюджет&nbsp;→</b>
                    </button>
                    <button className="halva-pill" onClick={() => document.getElementById('halva')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
                        <span className="tag">0-0-36</span>
                        <span><b style={{ fontWeight: 600 }}>Купите сейчас — платите потом</b><span style={{ color: 'var(--ink-muted)' }}> · рассрочка Халва</span></span>
                    </button>
                </div>
                {shown && (
                <div className={`hero-wrap${playing ? ' is-playing' : ''}`} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
                    onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
                    onTouchEnd={(e) => { if (touchX != null && count > 1) { const d = e.changedTouches[0].clientX - touchX; if (Math.abs(d) > 40) go(index + (d < 0 ? 1 : -1)) } setTouchX(null) }}
                    role={count > 1 ? 'group' : undefined} aria-roledescription={count > 1 ? 'carousel' : undefined} aria-label={count > 1 ? 'Новинки Whale Store' : undefined}>
                <Link key={slide ? slide.id : 'one'} href={href} className={`hero-show${slide ? ' hero-fade' : ''}`} aria-label={shown.title} style={{ color: 'inherit', textDecoration: 'none' }}>
                    <div style={{ position: 'relative' }}>
                        {photo ? (
                            <span className="hero-photo">
                                <CustomImage
                                    image={`/api/cutout?url=${encodeURIComponent(`${NEXT_PUBLIC_URL}/${photo.path}`)}&hq=1`}
                                    unoptimized
                                    priority
                                    title={photo.title}
                                    fill
                                    sizes="(max-width: 640px) 70vw, 380px"
                                />
                            </span>
                        ) : (
                            <svg className="pa" width="180" height="369" viewBox="0 0 160 328" aria-hidden="true">
                                <defs>
                                    <linearGradient id="g0" x1="0" y1="0" x2=".4" y2="1">
                                        <stop offset="0" stopColor="#B0485C" />
                                        <stop offset=".6" stopColor="#3A0F18" />
                                        <stop offset="1" stopColor="#0B1220" />
                                    </linearGradient>
                                </defs>
                                <rect x="2" y="2" width="156" height="324" rx="34" fill="#0B1220" stroke="#55688C" strokeWidth="2" />
                                <rect x="9" y="9" width="142" height="310" rx="28" fill="url(#g0)" />
                                <rect x="56" y="20" width="48" height="14" rx="7" fill="#05080F" />
                                <text x="80" y="104" textAnchor="middle" fontFamily="Space Grotesk,sans-serif" fontSize="38" fontWeight="500" fill="#FFFFFF">9:41</text>
                                <rect x="22" y="268" width="116" height="34" rx="17" fill="#FFFFFF" fillOpacity=".14" />
                            </svg>
                        )}
                    </div>
                    <div className="top">
                        <span className="chip-acc">{slide ? (slide.color || 'Whale Store') : `Новинка ${new Date().getFullYear()}`}</span>
                        <span className="instock"><i style={{ backgroundColor: 'var(--ok)' }}></i>В наличии</span>
                    </div>
                    <div className="price-card">
                        <b style={{ fontSize: '20px', fontWeight: 600, letterSpacing: '-.02em' }}>{shown.title}</b>
                        {slide ? <>
                            <span style={{ fontSize: '26px', fontWeight: 600, letterSpacing: '-.03em' }}>{fmt(slide.price)} ₽</span>
                            <span style={{ fontSize: '14px', color: 'var(--ink-muted)' }}>или от {fmt(slide.monthly)} ₽/мес · Халва 0-0-36</span>
                        </> : <>
                            {info.specs && <span style={{ fontSize: '14px', color: 'var(--ink-muted)' }}>{info.specs}</span>}
                            {info.price > 0 && <>
                                <span style={{ fontSize: '26px', fontWeight: 600, letterSpacing: '-.03em' }}>от {fmt(info.price)} ₽</span>
                                <span style={{ fontSize: '14px', color: 'var(--ink-muted)' }}>или от {fmt(halvaMonthly(info.price))} ₽/мес · Халва 0-0-36</span>
                            </>}
                        </>}
                    </div>
                </Link>
                <DolyamiBuyLink href={slide ? slide.dolyamiHref : info?.dolyamiHref} title={shown?.title} className="card-dolyami hero-dolyami" />
                {count > 1 && (
                    <div className="hero-ctl">
                        <div className="caro-pg" role="group" aria-label="Слайды">
                            <span className="caro-count" aria-hidden="true"><b>{two(index + 1)}</b> / {two(count)}</span>
                            {slides.map((s, i) => (
                                <button key={s.id} type="button" className="caro-seg" aria-label={`Слайд ${i + 1}: ${s.title}`} aria-current={i === index ? 'true' : undefined} onClick={() => go(i)}>
                                    <i key={i === index ? `on${index}${playing}` : 'off'} style={{ '--ms': `${INTERVAL}ms` }} />
                                </button>
                            ))}
                        </div>
                        <div className="caro-nav">
                            {auto && <button type="button" className="caro-btn-r" aria-label={stopped ? 'Включить прокрутку' : 'Остановить прокрутку'} aria-pressed={stopped} onClick={() => setStopped(v => !v)}>
                                {stopped
                                    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
                                    : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2" /><rect x="13.5" y="5" width="4" height="14" rx="1.2" /></svg>}
                            </button>}
                            <button type="button" className="caro-btn-r" aria-label="Предыдущий слайд" onClick={() => go(index - 1)}>
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                            </button>
                            <button type="button" className="caro-btn-r" aria-label="Следующий слайд" onClick={() => go(index + 1)}>
                                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                            </button>
                        </div>
                    </div>
                )}
                </div>
                )}
            </div>
            <div className="benefits">
                <div className="wrap">
                    <div className="benefit">
                        <span style={{ color: 'var(--sky)' }}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>
                        </span>
                        <span><b style={{ fontWeight: 600 }}>Только оригинал</b><small style={{ display: 'block', color: 'var(--ink-muted)', fontSize: '15px' }}>Проверяем каждое устройство</small></span>
                    </div>
                    <Link href="/warranty" className="benefit benefit-btn">
                        <span style={{ color: 'var(--sky)' }}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.4-.6-.6-2.4z" /></svg>
                        </span>
                        <span><b style={{ fontWeight: 600 }}>Гарантия и свой сервис&nbsp;→</b><small style={{ display: 'block', color: 'var(--ink-muted)', fontSize: '15px' }}>1 год на технику</small></span>
                    </Link>
                    <div className="benefit">
                        <span style={{ color: 'var(--sky)' }}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></svg>
                        </span>
                        <span><b style={{ fontWeight: 600 }}>Халва 0-0-36</b><small style={{ display: 'block', color: 'var(--ink-muted)', fontSize: '15px' }}>Купите сейчас, платите потом</small></span>
                    </div>
                    <div className="benefit">
                        <span style={{ color: 'var(--sky)' }}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></svg>
                        </span>
                        <span><b style={{ fontWeight: 600 }}>Магазин техники в Санкт-Петербурге</b><small style={{ display: 'block', color: 'var(--ink-muted)', fontSize: '15px' }}>Смотрите товар вживую</small></span>
                    </div>
                    <Link href="/delivery" className="benefit benefit-btn">
                        <span style={{ color: 'var(--sky)' }}>
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></svg>
                        </span>
                        <span><b style={{ fontWeight: 600 }}>Доставка по СПб и России&nbsp;→</b><small style={{ display: 'block', color: 'var(--ink-muted)', fontSize: '15px' }}>Курьером, экспресс или СДЭК</small></span>
                    </Link>
                </div>
            </div>
        </section>
    )
}