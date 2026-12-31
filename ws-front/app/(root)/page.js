export const revalidate = 60;

// app/page.js
import React from 'react'
import { axiosClient } from '@/http/axios'
import { burgundyIphone18Pro, accessoryPhoto } from '@/lib/category-photo'
import { slimProduct, brandCounts } from '@/lib/slim-product'
import Hero from './_components/hero'
import { cheapestOffer } from '@/lib/pricing'
import { getStaticAcc } from '@/lib/static-acc'
import { toSlide, pickCarouselProducts, carouselEnabled } from '@/lib/home-carousel'
import dynamic from 'next/dynamic'
import { pageMeta } from '@/lib/seo-server'
import { faqLd, ldJson } from '@/lib/seo'
import { FAQ_FALLBACK } from '@/lib/faq-default'

const Picker = dynamic(() => import('./_components/picker'))
const Category = dynamic(() => import('./_components/category'))
const News = dynamic(() => import('./_components/news'))
const Hits = dynamic(() => import('./_components/hits'))
const SpecialOrder = dynamic(() => import('./_components/special-order'))
const Specials = dynamic(() => import('./_components/specials'))
const Setup = dynamic(() => import('./_components/setup'))
const TradeInBlock = dynamic(() => import('./_components/tradein-block'))
const HalvaBlock = dynamic(() => import('./_components/halva-block'))
const BrandsBlock = dynamic(() => import('./_components/brands-block'))
const CompareBlock = dynamic(() => import('./_components/compare-block'))
const AccessoriesBlock = dynamic(() => import('./_components/accessories-block'))
const Review = dynamic(() => import('./_components/review'))
const Trio = dynamic(() => import('./_components/trio'))
const FAQ = dynamic(() => import('./_components/faq'))
const MapBlock = dynamic(() => import('./_components/map-block'))

const baseMeta = {
  title: 'Магазин техники Apple и электроники в Санкт-Петербурге | Whale Store',
  description: 'Оригинальные iPhone, Samsung, MacBook и AirPods в Санкт-Петербурге: гарантия 1 год, трейд-ин, рассрочка 0-0-36. Самовывоз сегодня на Бухарестской 94к1.',
}

// the admin «SEO» → «Главная» wins over the template above
export const generateMetadata = () => pageMeta('home', baseMeta, '/')

const getData = async () => {
  try {
    const [
      { data },
      { data: blog },
      { data: banner },
      smartphonesRes,
      accessoriesRes,
      faqRes,
      homeRes,
      statics,
      ...photoRes
    ] = await Promise.all([
      axiosClient.get(`/filtr/best-offers`),
      axiosClient.get('/blog/all/1/3'),
      axiosClient.get('/banner'),
      axiosClient.get('/product/category/slug/smartfony/1/500').catch(() => ({ data: { data: [] } })),
      axiosClient.get('/product/category/slug/aksessuary/1/8').catch(() => ({ data: { data: [] } })),
      axiosClient.get('/settings/public/faq').catch(() => ({ data: [] })), // answers from the admin («FAQ»)
      axiosClient.get('/settings/public/home').catch(() => ({ data: null })), // blocks order and the carousel («Витрина и порядок»)
      getStaticAcc(), // ready-made accessories (admin «Аксессуары»)
      // real photos for the «Популярные категории» tiles
      ...PHOTO_SLUGS.map(slug => axiosClient.get(`/product/category/slug/${slug}/1/12`).catch(() => ({ data: { data: [] } })))
    ]);

    const smartphones = smartphonesRes?.data?.data || [];
    const accessories = accessoriesRes?.data?.data || [];

    const photoLists = Object.fromEntries(PHOTO_SLUGS.map((slug, i) => [slug, photoRes[i]?.data?.data || []]))
    photoLists.smartfony = smartphones
    // «Б/У»: a clean studio photo of an earlier-generation iPhone (the used-device photos are shot on random backgrounds)
    photoLists.bu = smartphones.filter(p => /iphone\s*1[2-5]\b/i.test(p.title || '') && !p.isBt && !/б\/у|бу\s/i.test(p.title || ''))

    // carousel: the products chosen in the admin (fresh from the catalog), or the default lineup among the smartphones
    const home = homeRes?.data || null
    const wanted = Array.isArray(home?.carousel?.items) ? home.carousel.items : []
    const bySlug = {}
    await Promise.all(wanted.map(i => axiosClient.get(`/product/slug/${encodeURIComponent(i.slug)}`).then(r => { if (r.data) bySlug[i.slug] = r.data }).catch(() => { })))
    const slides = pickCarouselProducts(home?.carousel, bySlug, smartphones).map(toSlide).filter(Boolean)

    return {
      data,
      blog,
      banner,
      smartphones,
      accessories,
      statics,
      faq: Array.isArray(faqRes?.data) ? faqRes.data : [],
      photoLists,
      home,
      slides
    }
  } catch (error) {
    console.log(error)
    return {
      data: null,
      blog: null,
      banner: null,
      smartphones: [],
      accessories: [],
      statics: [],
      faq: [],
      photoLists: {},
      home: null,
      slides: []
    }
  }
}

// category tile → one real product photo (png/webp, so the cut-out sits on the tile)
const PHOTO_SLUGS = ['noutbuki', 'planshety', 'naushniki', 'smart-chasy']
const photoOf = (list = [], accept = () => true) => {
  for (const p of list.filter(accept)) {
    for (const v of (p.variants || [])) {
      const img = (v.images || []).find(i => /\.(png|webp)$/i.test(i.path || ''))
      if (img) return { path: img.path, title: p.title }
    }
  }
  return null
}

const isSmartphone = (p) => {
  if (!p) return false;
  if (p.categoryId === 1 || p.category?.id === 1) return true;
  const catName = p.category?.name || p.category?.slug || '';
  if (/smartfon|смартфон/i.test(catName)) return true;
  if (/iphone|galaxy\s+[szan]|pixel|xiaomi|poco|redmi/i.test(p.title || '')) {
    if (/airpods|watch|case|чехол|стекло|adapter|адаптер|magsafe/i.test(p.title || '')) return false;
    return true;
  }
  return false;
};

const Home = async () => {
  const { data, blog, banner, smartphones, accessories, statics, faq, photoLists, home, slides } = await getData()
  const catPhotos = Object.fromEntries(Object.entries(photoLists).map(([k, list]) => [k, photoOf(list)]).filter(([, v]) => v))
  const burgundy = burgundyIphone18Pro(smartphones)
  if (burgundy) catPhotos.smartfony = burgundy // the big tile: iPhone 18 Pro, Burgundy
  const accPhoto = accessoryPhoto(accessories)
  if (accPhoto) catPhotos.aksessuary = accPhoto // the «Аксессуары» tile: a real case

  // 1. Filter only smartphones
  const hitsPhones = (data?.hits || []).filter(isSmartphone);
  const newsPhones = (data?.news || []).filter(isSmartphone);
  const catalogPhones = (smartphones || []).filter(isSmartphone);

  // 2. News: ONLY products with the «Новинка» mark (or the list set by hand in the admin) — no padding with other products,
  //    otherwise a product whose mark was removed stays in the block and a freshly marked one is pushed out
  const manualNews = Array.isArray(home?.news) ? home.news : []
  const newsPool = [...catalogPhones, ...newsPhones, ...hitsPhones]
  const newsList = manualNews.length
    ? manualNews.map(n => newsPool.find(p => p.id === n.id || p.slug === n.slug)).filter(Boolean)
    : [...newsPhones]

  // 3. Prepare up to 8 smartphones for Hits
  const hitsList = [...hitsPhones];
  catalogPhones.forEach(cp => {
    if (hitsList.length < 4 && !hitsList.some(h => h.id === cp.id)) {
      hitsList.push(cp);
    }
  });

  // «Не можете выбрать?»: prices come from the catalog, not from text
  const modelPrice = (re) => {
    const p = (smartphones || []).find(x => re.test(x.title || '') && !x.isBt && !/б\/у/i.test(x.title || ''))
    return p ? cheapestOffer(p)?.price || 0 : 0
  }
  const comparePrices = { pro: modelPrice(/iphone\s*17\s*pro\s*max/i), air: modelPrice(/iphone\s*air/i) }

  // hero banner: the product flagged «Баннер на главной» in the admin
  const featured = slimProduct(data?.hero || null)

  // the page blocks in their order
  const blocks = [
    { key: 'picker', node: <Picker /> },
    { key: 'cats', node: <Category photos={catPhotos} /> },
    ...(newsList.length ? [{ key: 'news', node: <News products={newsList.map(slimProduct)} /> }] : []),
    { key: 'hits', node: <Hits hits={hitsList.slice(0, 4).map(slimProduct)} /> },
    { key: 'special', node: <SpecialOrder /> },
    { key: 'specials', node: <Specials /> },
    { key: 'setup', node: <Setup /> },
    { key: 'trade', node: <TradeInBlock /> },
    { key: 'halva', node: <HalvaBlock /> },
    { key: 'brands', node: <BrandsBlock brands={brandCounts(smartphones)} /> },
    { key: 'compare', node: <CompareBlock prices={comparePrices} /> },
    { key: 'acc', node: <AccessoriesBlock products={accessories.slice(0, 4).map(slimProduct)} statics={statics} /> },
    { key: 'reviews', node: <Review /> },
    { key: 'trio', node: <Trio /> },
    { key: 'faq', node: <FAQ items={faq} /> },
    { key: 'map', node: <MapBlock /> },
  ]

  // FAQPage: exactly the questions the «Частые вопросы» block shows (the admin list, or the built-in one)
  const shownFaq = faq.filter(x => x && String(x.q || '').trim() && String(x.a || '').trim())
  const faqMarkup = faqLd(shownFaq.length ? shownFaq : FAQ_FALLBACK)

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "alternateName": "Вэйл Стор",
    "name": "Whale store",
    "url": "https://whalestore.ru",
    "potentialAction": {
      "@type": "SearchAction",
      "target": "https://whalestore.ru/catalog?q={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  };

  return (
    <div id="app">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: ldJson(jsonLd) }}
      />
      {faqMarkup && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(faqMarkup) }} />}
      <Hero banner={banner} featured={featured} slides={carouselEnabled(home) ? slides : []} auto={home?.carousel?.auto !== false} />

      <div className="wrap stack">
        {blocks.map(b => <React.Fragment key={b.key}>{b.node}</React.Fragment>)}
      </div>
    </div>
  )
}

export default Home