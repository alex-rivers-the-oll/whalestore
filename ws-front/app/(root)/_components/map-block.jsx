"use client"
import StoreActions from '@/components/shared/store-actions'
import NevskyMap from './nevsky-map'
import React from 'react'
import { useStores } from '@/components/shared/stores-provider'

export default function MapBlock() {
    const { points } = useStores()
    const point = points.find(p => p.id === 'bukharest')
    const yaPt = point.map
    const dest = point.original ? '59.861169,30.391443' : encodeURIComponent('Санкт-Петербург, ' + point.address)
    const route = 'https://yandex.ru/maps/2/saint-petersburg/?rtext=~' + dest + '&rtt='
    const yaWalk = route + 'pd'
    const yaCar = route + 'auto'
    const yaMt = route + 'mt'
    const gm = 'https://www.google.com/maps/dir/?api=1&destination=' + dest

    return (
        <section className="section" id="map">
            <div className="sec-head">
                <div>
                    <span className="eyebrow">{point.address}</span>
                    <h2>Как нас найти</h2>
                </div>
                <a className="link-u" href={yaPt} target="_blank" rel="noopener noreferrer">Открыть на карте</a>
            </div>
            <div className="map-grid">
                {!point.original ? <iframe title={point.address} src={point.widget} loading="lazy" style={{width: '100%', minHeight: 320, border: 0}} /> : <a
                    className="map-art"
                    href={yaPt}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Открыть магазин на Бухарестской 94к1 в Яндекс Картах"
                >
                    <svg viewBox="0 0 640 420" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Схема проезда: от метро Проспект Славы по Бухарестской улице до магазина Whale Store, Бухарестская 94к1">
                        <rect width="640" height="420" fill="#E9ECF1" />
                        <g fill="#DDE2EA">
                            <rect x="40" y="30" width="170" height="90" rx="10" />
                            <rect x="40" y="150" width="170" height="110" rx="10" />
                            <rect x="40" y="290" width="170" height="100" rx="10" />
                            <rect x="340" y="30" width="120" height="120" rx="10" />
                            <rect x="490" y="30" width="120" height="120" rx="10" />
                            <rect x="340" y="200" width="120" height="90" rx="10" />
                            <rect x="490" y="200" width="120" height="90" rx="10" />
                            <rect x="340" y="330" width="270" height="70" rx="10" />
                        </g>
                        <rect x="350" y="40" width="100" height="70" rx="8" fill="#CFE6D4" />
                        <path d="M250 -10 V430" stroke="#FFFFFF" strokeWidth="44" />
                        <path d="M-10 175 H650" stroke="#FFFFFF" strokeWidth="22" />
                        <path d="M-10 315 H650" stroke="#FFFFFF" strokeWidth="40" />
                        <path d="M475 -10 V430" stroke="#FFFFFF" strokeWidth="18" />
                        <text x="262" y="408" fontFamily="Onest,sans-serif" fontSize="13" fill="#5A667A" transform="rotate(-90 262 408)">Бухарестская ул.</text>{" "}
                        <text x="20" y="342" fontFamily="Onest,sans-serif" fontSize="13" fill="#5A667A">пр. Славы</text>{" "}
                        <path d="M250 296 V118" stroke="#2F6BFF" strokeWidth="5" strokeDasharray="2 11" strokeLinecap="round" />
                        <g transform="translate(250 315)">
                            <circle r="17" fill="#D93A3A" />
                            <text y="6" textAnchor="middle" fontFamily="Onest,sans-serif" fontSize="17" fontWeight="700" fill="#fff">М</text>{" "}
                        </g>
                        <rect x="272" y="330" width="150" height="28" rx="14" fill="#FFFFFF" />
                        <text x="347" y="349" textAnchor="middle" fontFamily="Onest,sans-serif" fontSize="13" fontWeight="600" fill="#0B1220">Проспект Славы</text>{" "}
                        <g transform="translate(250 96)">
                            <path d="M0 18 C-14 4 -20 -4 -20 -14 a20 20 0 0 1 40 0 c0 10 -6 18 -20 32z" fill="#0B1220" />
                            <circle cy="-14" r="7" fill="#2F6BFF" />
                        </g>
                        <rect x="276" y="58" width="180" height="48" rx="12" fill="#0B1220" />
                        <text x="290" y="78" fontFamily="Onest,sans-serif" fontSize="14" fontWeight="600" fill="#fff">Whale Store</text>{" "}
                        <text x="290" y="96" fontFamily="Onest,sans-serif" fontSize="12" fill="#C3CCDB">Бухарестская 94к1</text>
                        <g transform="translate(600 380)">
                            <circle r="16" fill="#FFFFFF" />
                            <path d="M0 -10 L5 4 L0 1 L-5 4 Z" fill="#0B1220" />
                            <text y="-20" textAnchor="middle" fontFamily="Onest,sans-serif" fontSize="11" fill="#5A667A">С</text>
                        </g>
                    </svg>
                    <span className="map-note">Схема, не в масштабе</span>
                    <span className="map-open">
                        Открыть в Яндекс Картах
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </a>}
                <div className="map-info">
                    <div className="box">
                        <a href={yaPt} target="_blank" rel="noopener noreferrer" className="addr-big">Санкт-Петербург, {point.address}</a>
                        <span style={{ color: 'var(--muted)' }}>Ближайшее метро — {point.metro}. {point.note || (point.original && 'От станции идите по Бухарестской улице на север, магазин по ходу движения.')}</span>
                        <span style={{ fontWeight: 600 }}>{point.hours}</span>
                        {!point.active && <small>Самовывоз временно недоступен</small>}
                        <span style={{ userSelect: 'all', fontWeight: 600 }}>+7 (967) 536-89-03</span>
                    </div>
                    <StoreActions point={point} />
                    <b style={{ fontSize: '15px', marginTop: '4px' }}>Построить маршрут</b>
                    <div className="route-btns">
                        <a className="btn btn-accent" href={yaWalk} target="_blank" rel="noopener noreferrer">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="13" cy="4" r="2" /><path d="M10 21l2-6-3-3 1-5 4 3 3 1M9 12l-3 2" /></svg>
                            Пешком
                        </a>
                        <a className="btn btn-ink" href={yaCar} target="_blank" rel="noopener noreferrer">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 16h14v-4l-2-5H7l-2 5z" /><circle cx="8" cy="17" r="1.6" /><circle cx="16" cy="17" r="1.6" /></svg>
                            На машине
                        </a>
                        <a className="btn btn-line" href={yaMt} target="_blank" rel="noopener noreferrer">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="6" y="3" width="12" height="14" rx="3" /><path d="M6 11h12M8 21l2-4M16 21l-2-4" /></svg>
                            Транспортом
                        </a>
                    </div>
                    <span style={{ fontSize: '14px', color: 'var(--muted)' }}>
                        Маршрут откроется в Яндекс Картах от вашего местоположения. Есть и <a href={gm} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent-ink)' }}>Google Maps</a>.
                    </span>
                </div>
            </div>
            <NevskyMap />
        </section>
    )
}
