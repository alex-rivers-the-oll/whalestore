import Link from 'next/link'
import MapBlock from '../_components/map-block'
import { HOURS_INLINE } from '@/lib/site-hours'
import { MAX_URL } from '@/lib/site-links'
import { pageMeta } from '@/lib/seo-server'

const baseMeta = {
    title: 'Контакты магазина Whale store в Санкт-Петербурге',
    description: `Контакты Whale store: Санкт-Петербург, Бухарестская 94к1, м. Проспект Славы, ${HOURS_INLINE}. Телефон +7 (967) 536-89-03, Telegram, WhatsApp.`,
}

const MAPURL = 'https://yandex.ru/maps/2/saint-petersburg/?pt=30.391443,59.861169&z=17&l=map'

const ico = (d) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

const page = () => (
    <>
        <section className="page-head">
            <div className="wrap">
                <div className="crumbs">
                    <Link href="/">Главная</Link>
                    <span>/</span>
                    <span>Контакты</span>
                </div>
                <h1>Контакты</h1>
            </div>
        </section>

        <div className="wrap page-body">
            <div className="ct-g">
                <div className="ct">
                    <span className="pc-ic">{ico(<><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></>)}</span>
                    <b>Магазин</b>
                    <a className="addr-link dark" href={MAPURL} target="_blank" rel="noopener noreferrer">Санкт-Петербург, Бухарестская 94к1</a>
                    <span className="muted">м. Проспект Славы · {HOURS_INLINE}</span>
                </div>

                <div className="ct">
                    <span className="pc-ic">{ico(<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />)}</span>
                    <b>Телефон и почта</b>
                    <a href="tel:+79675368903" className="ct-big">+7 (967) 536-89-03</a>
                    <a href="mailto:whalestorespb@yandex.ru" className="muted">whalestorespb@yandex.ru</a>
                </div>

                <div className="ct">
                    <span className="pc-ic">{ico(<path d="M4 5h16v11H9l-5 4z" />)}</span>
                    <b>Мессенджеры</b>
                    <div className="soc-l">
                        <a href="https://t.me/whalestoreru" target="_blank" rel="noopener noreferrer">Telegram</a>
                        <a href="https://wa.me/79675368903" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                        <a href={MAX_URL} target="_blank" rel="noopener noreferrer">MAX</a>
                        <a href="https://vk.com/whalestoreru" target="_blank" rel="noopener noreferrer">VK</a>
                        <a href="https://www.avito.ru/brands/i239533097" target="_blank" rel="noopener noreferrer">Авито</a>
                    </div>
                </div>
            </div>

            <MapBlock />

            <p className="muted" style={{ fontSize: 14 }}>ИП Захаренко Д. К. · ИНН 780547800106 · ОГРНИП 324784700132946</p>
        </div>
    </>
)

export default page

// the admin «SEO» → «Страницы» wins over the template above
export const generateMetadata = () => pageMeta('contacts', baseMeta, '/contacts')
