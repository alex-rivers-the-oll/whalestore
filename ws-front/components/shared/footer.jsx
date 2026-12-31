"use client"
import React from 'react'
import Link from 'next/link'
import Image from 'next/image'

import { SKYLINE_SVG } from './skyline-svg'
import { HOURS_TEXT } from '@/lib/site-hours'
import { MAX_URL } from '@/lib/site-links'
import useSections from '@/lib/use-sections'
import { shownSections, catHref } from '@/lib/sections'
import { PRICE_NOTICE } from '@/components/shared/site-notices'

const Footer = () => {
    const sections = useSections() // the catalog list follows the admin («Разделы и подгруппы»)
    return (
        <footer>
            <div className="wrap">
                <div className="ft-sky" id="ftSky" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SKYLINE_SVG }} />
                
                <div className="f-cta">
                    <div className="big">Остались вопросы?<br/><span>Позвоните или напишите нам.</span></div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        <span style={{ color: '#fff', fontSize: '28px', fontWeight: 600, letterSpacing: '-.02em', userSelect: 'all' }}>+7 (967) 536-89-03</span>
                        <span style={{ color: 'var(--muted)', userSelect: 'all' }}>whalestorespb@yandex.ru</span>
                    </div>
                </div>
                
                <div className="f-cols">
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <Image src="/logo-4.png" alt="Вэйлстор" width={142} height={40} className="logo-img" style={{ alignSelf: 'flex-start', width: 'auto', height: 40, objectFit: 'contain' }} />
                        <Link className="addr-link" href="https://yandex.ru/maps/2/saint-petersburg/?pt=30.391443,59.861169&z=17&l=map" target="_blank" rel="noopener">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>
                            Санкт-Петербург, Бухарестская 94к1
                        </Link>
                        <span className="f-hours">{HOURS_TEXT}</span>
                        <div className="soc">
                            <Link href="https://t.me/whalestoreru" target="_blank" rel="noopener">Telegram</Link>
                            <Link href="https://wa.me/79675368903" target="_blank" rel="noopener">WhatsApp</Link>
                            <Link href={MAX_URL} target="_blank" rel="noopener">MAX</Link>
                            <Link href="https://vk.com/whalestoreru" target="_blank" rel="noopener">VK</Link>
                            <Link href="https://www.avito.ru/brands/i239533097" target="_blank" rel="noopener">Авито</Link>
                        </div>
                    </div>
                    
                    <nav aria-label="Каталог">
                        <b>Каталог</b>
                        {sections?.length
                            ? shownSections(sections).map(c => <Link key={c.id} href={catHref(c.slug)}><button>{c.name}</button></Link>)
                            : (<>
                                <Link href="/catalog/smartfony"><button>Смартфоны</button></Link>
                                <Link href="/catalog/planshety"><button>Планшеты</button></Link>
                                <Link href="/catalog/noutbuki"><button>Ноутбуки</button></Link>
                                <Link href="/catalog/naushniki"><button>Наушники</button></Link>
                                <Link href="/catalog/smart-chasy"><button>Смарт-часы</button></Link>
                                <Link href="/accessories"><button>Аксессуары</button></Link>
                                <Link href="/catalog/bu"><button>Б/У техника</button></Link>
                            </>)}
                    </nav>
                    
                    <nav aria-label="Покупателям">
                        <b>Покупателям</b>
                        <Link href="/delivery"><button>Доставка и оплата</button></Link>
                        <Link href="/warranty"><button>Гарантия</button></Link>
                        <Link href="/returns"><button>Возврат и обмен</button></Link>
                        <Link href="/trade-in"><button>Трейд-ин</button></Link>
                        <Link href="/repair"><button>Ремонт</button></Link>
                        <Link href="/#halva"><button>Рассрочка Халва</button></Link>
                        <Link href="/picker"><button>Подбор по бюджету</button></Link>
                        <Link href="/promo"><button>Акции</button></Link>
                        <Link href="/faq"><button>Вопросы и ответы</button></Link>
                    </nav>
                    
                    <nav aria-label="Компания">
                        <b>Компания</b>
                        <Link href="/contacts"><button>Контакты</button></Link>
                        <Link href="/#reviews"><button>Отзывы</button></Link>
                        <Link href="/compare"><button>Сравнение</button></Link>
                    </nav>
                </div>
                
                <div className="f-docs">
                    <Link href="/privacy"><button>Политика обработки персональных данных</button></Link>
                    <Link href="/consent"><button>Согласие на обработку персональных данных</button></Link>
                </div>
                
                <p className="f-note">{PRICE_NOTICE}</p>

                <div className="f-legal">
                    <span>© {new Date().getFullYear()} Whale Store · ИП Захаренко Д. К. · ИНН 780547800106 · ОГРНИП 324784700132946</span>
                    {/* <span>Тестовая версия редизайна</span> */}
                </div>
            </div>
        </footer>
    )
}

export default Footer