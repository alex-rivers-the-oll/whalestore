// Page <head>: every page gets its own og: / twitter: tags built from its own title and description, and a canonical address on the
// production domain (metadataBase in the root layout turns the relative paths below into https://whalestore.ru/…).
// canonical / og:url domain: the production site unless CANONICAL_URL says otherwise (a test environment can point it at itself)
export const SITE_URL = (process.env.CANONICAL_URL || 'https://whalestore.ru').replace(/\/+$/, '')
// 1200×630 preview for links shared in messengers / social networks (app/og-image.png)
const OG_IMAGE = { url: '/og-image.png', width: 1200, height: 630, alt: 'Whale Store — магазин оригинальной техники в Санкт-Петербурге' }

/**
 * @param {{ title?: string, description?: string, robots?: object, openGraph?: object }} meta the page's own title / description
 * @param {string} path the page's address on the site, e.g. '/repair'
 * @param {{ type?: string, images?: object[] }} [o] og:type and the picture when the page has its own (a product)
 */
export const withSeo = (meta, path, o = {}) => {
  const { title, description } = meta
  const images = o.images?.length ? o.images : [OG_IMAGE]
  return {
    ...meta,
    alternates: { canonical: path }, // also on closed pages: otherwise they would inherit the home page's canonical from the layout
    openGraph: { title, description, url: path, siteName: 'Whale store', locale: 'ru_RU', type: o.type || 'website', images },
    twitter: { card: 'summary_large_image', title, description, images: images.map((i) => i.url) },
  }
}

// ---------- admin «SEO» overrides ----------
// The admin keeps { pages: { home: { t, d } … }, cats: { smartfony: { t, d, text } … } }. An empty field keeps the template.

const filled = (s) => typeof s === 'string' && s.trim() ? s.trim() : ''

/** the page's own title / description replaced by what the admin typed (empty fields keep the template) */
export const applyOverride = (meta, ov) => {
  if (!ov || typeof ov !== 'object') return meta
  const t = filled(ov.t), d = filled(ov.d)
  return { ...meta, ...(t && { title: t }), ...(d && { description: d }) }
}

/** the override for a page / category, whatever shape the setting came in */
export const overrideOf = (seo, group, key) => (seo && typeof seo === 'object' && seo[group] && typeof seo[group] === 'object' ? seo[group][key] : null) || null

// ---------- descriptions from text written in the admin ----------

/** text from the admin as plain sentences: no markdown marks, bullets or HTML tags, one space between words */
export const plainText = (s = '') => String(s || '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/[*_#`>]+/g, ' ')
  .replace(/^[\s•\-–—]+/gm, '')
  .replace(/\s+/g, ' ')
  .trim()

// a heading line in a pasted description: short and without a full stop («Купить iPhone 18 Pro в Санкт-Петербурге», «Что нового»)
const isHeadingLine = (line) => line.length < 70 && !/[.!?…:]$/.test(line)

/**
 * A meta description (≤ max characters) cut from a longer text: headings are skipped, whole sentences are kept,
 * a sentence that does not fit is cut at a word with «…».
 */
export const cutDescription = (text = '', max = 160) => {
  const lines = String(text || '').split(/\r?\n/).map((l) => plainText(l)).filter(Boolean)
  const body = lines.filter((l) => !isHeadingLine(l))
  const source = (body.length ? body : lines).join(' ')
  if (!source) return ''
  if (source.length <= max) return source
  let out = ''
  for (const sentence of source.match(/[^.!?…]+[.!?…]+(\s|$)/g) || []) {
    const next = (out + sentence).trim()
    if (next.length > max) break
    out = next + ' '
  }
  out = out.trim()
  if (out.length >= max * 0.6) return out
  const cut = source.slice(0, max - 1)
  return cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : cut.length).replace(/[,;:\s–—-]+$/, '') + '…'
}

const PRODUCT_TITLE_MAX = 75

/** product <title>: the full template when it fits in 75 characters, shorter templates for long names */
export const productTitle = (name = '') => {
  const n = String(name || '').trim()
  const variants = [
    `Купить ${n} в СПб — оригинал, рассрочка 0-0-36 | Whale Store`,
    `Купить ${n} в СПб — оригинал | Whale Store`,
    `${n} — купить в СПб | Whale Store`,
  ]
  return variants.find((t) => t.length <= PRODUCT_TITLE_MAX) || `${n} | Whale Store`
}

/**
 * Product meta description, in order: the short description (the variant's «Описание варианта» field in the admin),
 * the start of the product description, the template.
 */
export const productDescription = (product = {}, name = '') => {
  const short = (product.variants || []).map((v) => plainText(v?.description)).find((s) => s.length >= 50)
  if (short) return cutDescription(short)
  const fromText = cutDescription(product.description || '')
  if (fromText.length >= 70) return fromText
  return `${name}: оригинал, гарантия 1 год, трейд-ин и рассрочка 0-0-36. Самовывоз сегодня на Бухарестской 94к1 или доставка по СПб и России.`
}

// ---------- schema.org (JSON-LD) ----------

/** absolute address on the production site */
export const absUrl = (path = '/') => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`)

/** BreadcrumbList from [[name, path], …] — the same chain the page shows */
export const breadcrumbLd = (items = []) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.filter(([name]) => filled(name)).map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: String(name).trim(),
    item: absUrl(path),
  })),
})

/** FAQPage from [{ q, a }] — only questions that have an answer; null when there is nothing to mark up */
export const faqLd = (items = []) => {
  const list = (items || []).filter((x) => x && filled(x.q) && filled(x.a))
  if (!list.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: list.map((x) => ({
      '@type': 'Question',
      name: x.q.trim(),
      acceptedAnswer: { '@type': 'Answer', text: plainText(x.a) },
    })),
  }
}

/** the JSON for a <script type="application/ld+json">: «<» escaped so text from the admin cannot close the tag */
export const ldJson = (data) => JSON.stringify(data).replace(/</g, '\\u003c')

// ---------- admin «SEO» → products / redirects / counters ----------
// seo.products[<slug>] = { t, d, noindex }  ·  seo.redirects = [{ from, to }]  ·  seo.codes = { ga4, bing, google, yandex }

/** the admin's SEO entry for a product: { t, d, noindex } or {} */
export const productOverride = (seo, slug) => {
  const v = seo && seo.products && typeof seo.products === 'object' ? seo.products[String(slug || '').split('?')[0]] : null
  return v && typeof v === 'object' ? v : {}
}

/** a path as the admin may type it: «whalestore.ru/old/», «https://whalestore.ru/old?x» → «/old»; anything else → '' */
export const cleanPath = (raw = '') => {
  let s = String(raw || '').trim()
  if (!s) return ''
  s = s.replace(/^https?:\/\/(www\.)?whalestore\.ru/i, '').replace(/^(www\.)?whalestore\.ru/i, '')
  if (!s.startsWith('/')) s = '/' + s
  s = s.split('#')[0].split('?')[0]
  try { s = decodeURI(s) } catch { /* keep as typed */ }
  s = s.replace(/\/{2,}/g, '/')
  return s.length > 1 ? s.replace(/\/+$/, '') : s
}

// addresses a redirect may never take over: the site's own machinery and service routes
const PROTECTED = /^\/(_next|api|admin|admin-[^/]*|robots\.txt|sitemap\.xml|llms\.txt|favicon\.ico|icon\.png|og-image\.png|fonts|images|doc)(\/|$)/

/**
 * The admin's redirect list made safe: both ends are paths on this site, «from» is not the home page or a service route,
 * no duplicates, no loops (a → b → a), chains are resolved to the final address (a → b → c becomes a → c).
 * @returns {Map<string, string>}
 */
export const redirectMap = (list = []) => {
  const raw = new Map()
  for (const r of Array.isArray(list) ? list : []) {
    const from = cleanPath(r?.from), to = cleanPath(r?.to)
    if (!from || !to || from === '/' || from === to || PROTECTED.test(from) || raw.has(from)) continue
    raw.set(from, to)
  }
  const out = new Map()
  for (const [from] of raw) {
    let to = raw.get(from), seen = new Set([from])
    while (raw.has(to) && !seen.has(to)) { seen.add(to); to = raw.get(to) }
    if (!seen.has(to)) out.set(from, to) // a loop leads back into the chain: dropped
  }
  return out
}

// the formats each service hands out; anything else is ignored, so text from the admin can never become markup
const CODE_FORMATS = {
  ga4: /^G-[A-Z0-9]{4,15}$/,
  bing: /^[A-F0-9]{32}$/,
  google: /^[A-Za-z0-9_-]{20,100}$/,
  yandex: /^[a-f0-9]{16}$/,
}

/** counter / verification codes from the admin, only those in the right format: { ga4?, bing?, google?, yandex? } */
export const validCodes = (codes) => {
  const out = {}
  if (!codes || typeof codes !== 'object') return out
  for (const [k, re] of Object.entries(CODE_FORMATS)) {
    let v = String(codes[k] || '').trim()
    // a whole <meta …content="…"> pasted from the service: keep only the code
    const m = v.match(/content=["']([^"']+)["']/i)
    if (m) v = m[1].trim()
    if (k === 'bing') v = v.toUpperCase()
    if (re.test(v)) out[k] = v
  }
  return out
}
