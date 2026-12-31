"use client"
import React from 'react'
import Link from 'next/link'
import CustomImage from '@/components/shared/image'
import { NEXT_PUBLIC_URL } from '@/http/axios'

// the real product photo of the tile (on the dark tile the white background is cut out by /api/cutout); without one the tile keeps its drawn illustration
// «Смарт-часы», «Б/У техника» and «Ноутбуки»: the category pictures of the old site (whalestore.ru), re-cut onto a transparent background
// at 2x (public/images/cat) — they are served as they are, so the edges stay clean
const LOCAL = {
    'smart-chasy': { path: '/images/cat/smart-chasy.webp', title: 'Смарт-часы', local: true },
    bu: { path: '/images/cat/bu.webp', title: 'Б/У техника', local: true },
    noutbuki: { path: '/images/cat/noutbuki.webp', title: 'Ноутбуки', local: true },
}

const Photo = ({ photo, dark, badge, hq }) => photo && (
    <span className={`cat-photo${dark ? ' dark' : ''}${photo.local ? ' wide' : ''}`}>
        <CustomImage
            image={photo.local ? photo.path : dark ? `/api/cutout?url=${encodeURIComponent(`${NEXT_PUBLIC_URL}/${photo.path}`)}${hq ? '&hq=1' : ''}` : `${NEXT_PUBLIC_URL}/${photo.path}`}
            unoptimized={dark || photo.local}
            title={photo.title}
            fill
            sizes="(max-width: 640px) 45vw, 300px"
            style={dark ? undefined : { mixBlendMode: 'multiply' }}
        />
        {badge && (
            <span className="cat-badge" aria-label="Проверено">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
            </span>
        )}
    </span>
)

export default function Category({ photos = {} }) {
    return (
        <section className="section">
            <div className="sec-head">
                <div>
                    <span className="eyebrow">Каталог</span>
                    <h2>Популярные категории</h2>
                </div>
                <Link href="/catalog" className="link-u">Все категории</Link>
            </div>
            <div className="bento">
                <Link href="/catalog/smartfony" className={`cat big${photos['smartfony'] ? ' has-photo' : ''}`}>
                    <span className="name">Смартфоны<span className="sub">iPhone, Samsung, Google Pixel</span></span>
                    <svg className="art" style={{ right: '8px', bottom: '-40px' }} width="300" height="380" viewBox="0 0 300 380" aria-hidden="true">
                        <defs>
                            <linearGradient id="csb" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0" stopColor="#3A4D70" />
                                <stop offset="1" stopColor="#18233A" />
                            </linearGradient>
                            <linearGradient id="css" x1="0" y1="0" x2=".4" y2="1">
                                <stop offset="0" stopColor="#2F6BFF" />
                                <stop offset=".55" stopColor="#1B2C5C" />
                                <stop offset="1" stopColor="#0B1220" />
                            </linearGradient>
                        </defs>
                        <g transform="rotate(-10 110 200)">
                            <rect x="20" y="40" width="170" height="330" rx="34" fill="url(#csb)" stroke="#55688C" strokeWidth="1.5" />
                            <rect x="34" y="56" width="92" height="92" rx="24" fill="#0F1829" stroke="#55688C" />
                            <circle cx="60" cy="82" r="18" fill="#0B1220" stroke="#6B7FA3" strokeWidth="2" />
                            <circle cx="60" cy="82" r="9" fill="#1B2C5C" />
                            <circle cx="100" cy="82" r="18" fill="#0B1220" stroke="#6B7FA3" strokeWidth="2" />
                            <circle cx="100" cy="82" r="9" fill="#1B2C5C" />
                            <circle cx="60" cy="122" r="18" fill="#0B1220" stroke="#6B7FA3" strokeWidth="2" />
                            <circle cx="60" cy="122" r="9" fill="#1B2C5C" />
                            <circle cx="100" cy="122" r="6" fill="#E9D9A8" fillOpacity=".8" />
                        </g>
                        <g transform="rotate(6 220 220)">
                            <rect x="130" y="40" width="160" height="320" rx="34" fill="#0B1220" stroke="#6B7FA3" strokeWidth="2" />
                            <rect x="138" y="48" width="144" height="304" rx="27" fill="url(#css)" />
                            <rect x="186" y="60" width="48" height="14" rx="7" fill="#05080F" />
                            <text x="210" y="140" textAnchor="middle" fontFamily="Space Grotesk,sans-serif" fontSize="40" fontWeight="500" fill="#FFFFFF">9:41</text>
                        </g>
                    </svg>
                    <Photo photo={photos['smartfony']} dark hq />
                    <span className="go">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </Link>

                <Link href="/catalog/noutbuki" className={`cat${LOCAL['noutbuki'] ? ' has-photo' : ''}`}>
                    <span className="name">Ноутбуки</span>
                    <span className="art" style={{ right: '-24px', bottom: '14px' }}>
                        <svg className="pa" width="190" height="129" viewBox="0 0 190 130" aria-hidden="true">
                            <defs>
                                <linearGradient id="g6" x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0" stopColor="#2F6BFF" />
                                    <stop offset="1" stopColor="#0B1220" />
                                </linearGradient>
                                <linearGradient id="g7" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0" stopColor="#D5D8DC" />
                                    <stop offset="1" stopColor="#a6a8ac" />
                                </linearGradient>
                            </defs>
                            <rect x="20" y="4" width="150" height="104" rx="9" fill="#c0c2c6" />
                            <rect x="25" y="9" width="140" height="94" rx="5" fill="#1A2333" />
                            <rect x="29" y="13" width="132" height="86" rx="3" fill="url(#g6)" />
                            <rect x="88" y="13" width="14" height="4" rx="2" fill="#05080F" />
                            <path d="M4 108H186L180 120Q178 124 172 124H18Q12 124 10 120Z" fill="url(#g7)" />
                            <rect x="80" y="108" width="30" height="4" rx="2" fill="#95979a" />
                        </svg>
                    </span>
                    <Photo photo={LOCAL['noutbuki']} />
                    <span className="go">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </Link>

                <Link href="/catalog/planshety" className={`cat${photos['planshety'] ? ' has-photo' : ''}`}>
                    <span className="name">Планшеты</span>
                    <span className="art" style={{ right: '-14px', bottom: '-22px' }}>
                        <svg width="150" height="170" viewBox="0 0 150 170" aria-hidden="true">
                            <defs>
                                <linearGradient id="cts" x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0" stopColor="#8FB0FF" />
                                    <stop offset=".5" stopColor="#2F6BFF" />
                                    <stop offset="1" stopColor="#14204A" />
                                </linearGradient>
                            </defs>
                            <g transform="rotate(-8 75 85)">
                                <rect x="14" y="10" width="118" height="156" rx="14" fill="#1A2333" />
                                <rect x="20" y="16" width="106" height="144" rx="9" fill="url(#cts)" />
                            </g>
                            <g transform="rotate(32 120 90)">
                                <rect x="114" y="8" width="9" height="140" rx="4.5" fill="#F4F5F7" stroke="#C9D0DB" />
                                <path d="M114 148L118.5 162L123 148Z" fill="#C9D0DB" />
                            </g>
                        </svg>
                    </span>
                    <Photo photo={photos['planshety']} />
                    <span className="go">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </Link>

                <Link href="/catalog/naushniki" className={`cat${photos['naushniki'] ? ' has-photo' : ''}`}>
                    <span className="name">Наушники</span>
                    <span className="art" style={{ right: '-10px', bottom: '6px' }}>
                        <svg className="pa" width="160" height="150" viewBox="0 0 160 150" aria-hidden="true">
                            <defs>
                                <linearGradient id="g8" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0" stopColor="#FFFFFF" />
                                    <stop offset="1" stopColor="#DCE1E8" />
                                </linearGradient>
                            </defs>
                            <rect x="20" y="60" width="120" height="84" rx="34" fill="url(#g8)" stroke="#C9D0DB" strokeWidth="1.5" />
                            <path d="M22 88H138" stroke="#C9D0DB" strokeWidth="1.5" />
                            <circle cx="80" cy="112" r="3" fill="#3DDC97" />
                            <g transform="rotate(-18 48 40)">
                                <ellipse cx="48" cy="28" rx="17" ry="15" fill="#F4F5F7" stroke="#C9D0DB" strokeWidth="1.5" />
                                <rect x="42" y="34" width="11" height="40" rx="5.5" fill="#F4F5F7" stroke="#C9D0DB" strokeWidth="1.5" />
                                <circle cx="44" cy="24" r="4" fill="#1A2333" />
                            </g>
                            <g transform="rotate(18 112 40)">
                                <ellipse cx="112" cy="28" rx="17" ry="15" fill="#F4F5F7" stroke="#C9D0DB" strokeWidth="1.5" />
                                <rect x="107" y="34" width="11" height="40" rx="5.5" fill="#F4F5F7" stroke="#C9D0DB" strokeWidth="1.5" />
                                <circle cx="116" cy="24" r="4" fill="#1A2333" />
                            </g>
                        </svg>
                    </span>
                    <Photo photo={photos['naushniki']} />
                    <span className="go">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </Link>

                <Link href="/catalog/smart-chasy" className={`cat${LOCAL['smart-chasy'] ? ' has-photo' : ''}`}>
                    <span className="name">Смарт-часы</span>
                    <span className="art" style={{ right: '8px', bottom: '-30px' }}>
                        <svg width="120" height="200" viewBox="0 0 120 200" aria-hidden="true">
                            <rect x="32" y="0" width="56" height="60" rx="14" fill="#DDE3EC" />
                            <rect x="32" y="140" width="56" height="60" rx="14" fill="#DDE3EC" />
                            <rect x="14" y="44" width="92" height="112" rx="28" fill="#1A2333" stroke="#55688C" strokeWidth="1.5" />
                            <rect x="104" y="80" width="6" height="22" rx="3" fill="#55688C" />
                            <rect x="22" y="52" width="76" height="96" rx="21" fill="#05080F" />
                            <circle cx="60" cy="100" r="30" fill="none" stroke="#2F6BFF" strokeWidth="7" strokeLinecap="round" strokeDasharray="150 189" />
                            <circle cx="60" cy="100" r="20" fill="none" stroke="#3DDC97" strokeWidth="7" strokeLinecap="round" strokeDasharray="90 126" />
                            <circle cx="60" cy="100" r="10" fill="none" stroke="#F2A33A" strokeWidth="7" strokeLinecap="round" strokeDasharray="48 63" />
                        </svg>
                    </span>
                    <Photo photo={LOCAL['smart-chasy']} />
                    <span className="go">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </Link>

                <Link href="/catalog/bu" className={`cat soft${LOCAL['bu'] ? ' has-photo' : ''}`}>
                    <span className="name">Б/У техника<span className="sub">Проверено, с гарантией</span></span>
                    <svg className="art bu-art" style={{ right: '-4px', bottom: '-18px' }} width="190" height="190" viewBox="0 0 190 190" aria-hidden="true">
                        <defs>
                            <linearGradient id="bu-back" x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0" stopColor="#E7EAF0" />
                                <stop offset="1" stopColor="#B9C0CC" />
                            </linearGradient>
                            <linearGradient id="bu-scr" x1="0" y1="0" x2=".5" y2="1">
                                <stop offset="0" stopColor="#6E95FF" />
                                <stop offset=".55" stopColor="#2F6BFF" />
                                <stop offset="1" stopColor="#14204A" />
                            </linearGradient>
                        </defs>
                        <g transform="rotate(-12 70 110)">
                            <rect x="22" y="30" width="86" height="156" rx="20" fill="url(#bu-back)" stroke="#A3ABB9" strokeWidth="1.5" />
                            <rect x="30" y="38" width="42" height="42" rx="12" fill="#F4F5F8" stroke="#A3ABB9" />
                            <circle cx="43" cy="51" r="8" fill="#1A2333" stroke="#8D96A6" strokeWidth="1.5" />
                            <circle cx="60" cy="51" r="8" fill="#1A2333" stroke="#8D96A6" strokeWidth="1.5" />
                            <circle cx="51" cy="68" r="8" fill="#1A2333" stroke="#8D96A6" strokeWidth="1.5" />
                        </g>
                        <g transform="rotate(8 120 120)">
                            <rect x="74" y="26" width="82" height="152" rx="20" fill="#0B1220" stroke="#55688C" strokeWidth="1.5" />
                            <rect x="79" y="31" width="72" height="142" rx="16" fill="url(#bu-scr)" />
                            <rect x="102" y="37" width="26" height="8" rx="4" fill="#05080F" />
                            <text x="115" y="84" textAnchor="middle" fontFamily="Space Grotesk,sans-serif" fontSize="22" fontWeight="500" fill="#FFFFFF">9:41</text>
                        </g>
                        <g className="bu-badge">
                            <circle cx="150" cy="48" r="28" fill="#2F6BFF" fillOpacity=".18" />
                            <circle cx="150" cy="48" r="21" fill="#2F6BFF" stroke="#FFFFFF" strokeWidth="3" />
                            <path d="M140 48l7 7l13-14" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                        </g>
                    </svg>
                    <Photo photo={LOCAL['bu']} badge />
                    <span className="go">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </Link>
                <Link href="/catalog/aksessuary" className={`cat${photos['aksessuary'] ? ' has-photo' : ''}`}>
                    <span className="name">Аксессуары<span className="sub">Чехлы, стёкла, зарядки</span></span>
                    <svg className="art" style={{ right: '10px', bottom: '-6px' }} width="120" height="120" viewBox="0 0 120 120" aria-hidden="true">
                        <rect x="34" y="22" width="52" height="88" rx="14" fill="#E7EAF0" stroke="#A3ABB9" strokeWidth="1.5" />
                        <rect x="42" y="30" width="36" height="72" rx="9" fill="#2F6BFF" fillOpacity=".85" />
                        <path d="M60 8v12M54 8v12M66 8v12" stroke="#55688C" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                    <Photo photo={photos['aksessuary']} />
                    <span className="go">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg>
                    </span>
                </Link>
            </div>
        </section>
    )
}