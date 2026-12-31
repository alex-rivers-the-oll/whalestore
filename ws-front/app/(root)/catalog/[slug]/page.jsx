import { notFound } from 'next/navigation'
import { axiosClient } from '@/http/axios'
import CatalogPage from '../page'
import { withSeo, applyOverride, breadcrumbLd, ldJson } from '@/lib/seo'
import { categorySeo } from '@/lib/seo-server'

export const revalidate = 60

// sections of the catalog that are not API categories (the catalog page filters them itself)
const VIRTUAL = { iphone: 'iPhone', bu: 'Б/У техника' }

const findCategory = async (slug) => {
    if (VIRTUAL[slug]) return { slug, name: VIRTUAL[slug] }
    try {
        const { data } = await axiosClient.get('/category')
        return (data || []).find(c => c.slug === slug && !c.hidden) || null // a section hidden in the admin is not on the site
    } catch {
        return null
    }
}

export async function generateMetadata({ params }) {
    const { slug } = await params
    const cat = await findCategory(slug)
    if (!cat) return {}
    const name = cat.name || slug
    const base = {
        title: `${name} в Санкт-Петербурге — купить в Whale Store`,
        description: `${name} в Санкт-Петербурге: оригинал, гарантия 1 год, трейд-ин и рассрочка 0-0-36. Самовывоз сегодня на Бухарестской 94к1 или доставка по СПб и России.`,
    }
    // the admin «SEO» → «Категории» wins over the template above
    return withSeo(applyOverride(base, await categorySeo(slug)), `/catalog/${slug}`)
}

// the category text from the admin («SEO» → «Категории» → «Текст категории»): paragraphs split by empty lines / line breaks
const paragraphsOf = (text = '') => String(text || '').split(/\r?\n+/).map(s => s.trim()).filter(Boolean)

// /catalog/<category> shows the category itself (it used to bounce to /catalog?cat=…); an unknown category is a 404, not an error
export default async function CatalogSlugPage({ params, searchParams }) {
    const { slug } = await params
    const cat = await findCategory(slug)
    if (!cat) notFound()
    const sp = (await searchParams) || {}
    const { text } = await categorySeo(slug)
    const paragraphs = paragraphsOf(text)
    const crumbs = breadcrumbLd([['Главная', '/'], ['Каталог', '/catalog'], [cat.name || slug, `/catalog/${slug}`]])
    return (
        <>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(crumbs) }} />
            <CatalogPage searchParams={Promise.resolve({ ...sp, cat: slug })} />
            {paragraphs.length > 0 && (
                <section className="section">
                    <div className="wrap" style={{ maxWidth: 860, display: 'grid', gap: 12, color: 'var(--ink-muted)', lineHeight: 1.6 }}>
                        {paragraphs.map((p, i) => <p key={i} style={{ margin: 0 }}>{p}</p>)}
                    </div>
                </section>
            )}
        </>
    )
}
