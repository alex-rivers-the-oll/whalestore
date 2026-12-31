"use client"
import PickupChoice from '@/components/shared/pickup-choice'
import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { axiosClient, NEXT_PUBLIC_URL } from '@/http/axios'
import { useCompareStore } from '@/components/store/use-compare'
import { useProductStore } from '@/components/store/use-product'
import ProductCardV2 from '@/components/shared/product-card-v2'
import { cleanTitle } from '@/lib/titles'
import { formatColorName } from '@/lib/utils'
import { toast } from 'sonner'
import { formatMemory, formatDiagonal } from '@/lib/format-spec'

function plural(n, forms) {
    const mod10 = n % 10, mod100 = n % 100
    if (mod100 >= 11 && mod100 <= 19) return forms[2]
    if (mod10 === 1) return forms[0]
    if (mod10 >= 2 && mod10 <= 4) return forms[1]
    return forms[2]
}

const rub = (n) => `${Number(n).toLocaleString('ru-RU')} ₽`
const imgSrc = (path) => (!path ? null : path.startsWith('http') ? path : `${NEXT_PUBLIC_URL}/${path.replace(/^\//, '')}`)

// One compare column = one variant (+ SIM) of a product
function pick(product, entry) {
    const variant = (product?.variants || []).find(v => v.id === entry.variantId) || null
    const sim = variant ? (variant.simTypes || []).find(x => x.simTypeId === entry.simTypeId) || null : null
    return { variant, sim }
}

function priceOf(variant, sim) {
    if (sim && Number(sim.price) > 0) return Number(sim.price)
    return Number(variant?.price) > 0 ? Number(variant.price) : 0
}

const diagText = formatDiagonal

// each row gets (product, variant, sim)
const ROWS = [
    ['Цена', (p, v, s) => { const m = priceOf(v, s); return m ? rub(m) : 'нет в наличии' }],
    ['Бренд', (p) => (typeof p.brand === 'object' ? p.brand?.name : p.brand)],
    ['Память', (p, v) => formatMemory(v?.memory?.name)],
    ['Цвет', (p, v) => v?.color?.name && formatColorName(v.color.name)],
    ['SIM', (p, v, s) => s?.simType?.name],
    ['Экран', (p, v) => [diagText(v?.diagonal || p.diagonal), p.screenType, p.resolution, p.refreshRate].filter(Boolean).join(', ')],
    ['Процессор', (p) => p.processor],
    ['ОС', (p) => [p.system, p.version].filter(Boolean).join(' ')],
    ['Аккумулятор', (p) => p.akb],
    ['Размеры', (p, v) => v?.size || p.size],
    ['Яркость', (p) => p.brightness],
    ['Плотность пикселей', (p) => p.density],
    ['Стекло', (p) => p.glass],
    ['Always On Display', (p) => p.aod],
    ['Класс', (p) => p.class],
    ['Серия', (p) => p.series],
]

export default function CompareClient() {
    const { items, remove, clear } = useCompareStore()
    const { addProduct, findProductInCart } = useProductStore()
    const [mounted, setMounted] = useState(false)
    const [products, setProducts] = useState({}) // slug -> full product (false = failed)
    const [onlyDiff, setOnlyDiff] = useState(false)
    const [suggest, setSuggest] = useState([])

    useEffect(() => setMounted(true), [])

    const uniqueSlugs = useMemo(() => Array.from(new Set(items.map(i => i.slug))), [items])

    // load full specs for every product in the list
    useEffect(() => {
        if (!mounted) return
        const slugs = uniqueSlugs.filter(sl => products[sl] === undefined)
        if (!slugs.length) return
        let alive = true
        Promise.all(slugs.map(sl =>
            axiosClient.get(`/product/slug/${sl}`).then(r => [sl, r.data]).catch(() => [sl, null])
        )).then(res => {
            if (!alive) return
            setProducts(prev => {
                const next = { ...prev }
                res.forEach(([sl, data]) => { next[sl] = data || false }) // false = failed, don't retry
                return next
            })
        })
        return () => { alive = false }
    }, [mounted, uniqueSlugs, products])

    // "Популярные для сравнения" when fewer than 2 items
    useEffect(() => {
        if (!mounted || items.length >= 2 || suggest.length) return
        axiosClient.get('/product/all/1/200').then(r => {
            const raw = (r.data?.data || []).filter(p => p.categoryId === 1 && !p.isBt && !/б\/у/i.test(p.title || '')).sort((a, b) => (b.isHit ? 1 : 0) - (a.isHit ? 1 : 0))
            setSuggest(raw)
        }).catch(() => { })
    }, [mounted, items.length, suggest.length])

    // resolved columns: { entry, product, variant, sim }
    const cols = items.map(entry => {
        const product = products[entry.slug] || null
        return { entry, product, ...(product ? pick(product, entry) : { variant: null, sim: null }) }
    })
    const ready = cols.filter(c => c.product)
    const loading = mounted && items.length > 0 && items.some(i => products[i.slug] === undefined)

    const rows = useMemo(() => {
        const out = ROWS.map(([label, fn]) => {
            const vals = ready.map(c => String(fn(c.product, c.variant, c.sim) ?? '').trim() || '—')
            return { label, vals, diff: vals.some(v => v !== vals[0]), empty: vals.every(v => v === '—') }
        }).filter(r => !r.empty)
        return onlyDiff ? out.filter(r => r.diff) : out
    }, [ready, onlyDiff])

    const suggestCards = useMemo(() => {
        const ids = new Set(items.map(i => i.id))
        // one card per model: the same model can come as several products (and each has many colours / memory / SIM variants)
        const seen = new Set()
        return suggest
            .filter(p => !ids.has(p.id))
            .filter(p => { const k = cleanTitle(p.title || '').toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })
            .slice(0, 6)
    }, [suggest, items])

    const handleAdd = ({ product, variant, sim }) => {
        if (!variant || variant.isAvailable === false || !priceOf(variant, sim)) { toast.error('Товар временно недоступен'); return }
        addProduct(product, variant, variant.color || null, sim)
        toast.success('Товар добавлен в корзину')
    }

    const inCart = ({ product, variant, sim }) => {
        if (!variant) return false
        const simId = sim?.simTypeId || sim?.simType?.id || null
        return !!findProductInCart(product.id, variant.memoryId, simId, variant.diagonal, variant.color?.id)
    }

    const crumbs = (
        <div className="crumbs">
            <Link href="/">Главная</Link>
            <span>/</span>
            <span>Сравнение</span>
        </div>
    )

    if (!mounted || items.length < 2) {
        const first = items[0]
        return (
            <>
                <section className="page-head">
                    <div className="wrap">
                        {crumbs}
                        <h1>Сравнение</h1>
                        <p style={{ margin: 0, color: 'var(--ink-muted)' }}>Выберите 2–4 устройства — покажем характеристики рядом и выделим различия.</p>
                    </div>
                </section>
                <div className="wrap page-body">
                    {mounted && first && (
                        <div className="box">
                            <b>В сравнении: {first.title}</b>
                            <span className="muted">Добавьте ещё хотя бы одно устройство.</span>
                        </div>
                    )}
                    <div className="sec-head"><div><h2 style={{ fontSize: 28 }}>Популярные для сравнения</h2></div></div>
                    <div className="grid-p">
                        {suggestCards.map(item => (
                            <ProductCardV2 key={item.id} product={item} />
                        ))}
                    </div>
                </div>
            </>
        )
    }

    return (
        <>
            <section className="page-head">
                <div className="wrap">
                    {crumbs}
                    <h1>Сравнение</h1>
                    <span style={{ color: 'var(--ink-muted)' }}>
                        {items.length} {plural(items.length, ['устройство', 'устройства', 'устройств'])} · различия выделены
                    </span>
                </div>
            </section>

            <div className="wrap page-body">
                <div className="toolbar">
                    <label className="chk" htmlFor="cmpd">
                        <input type="checkbox" id="cmpd" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
                        <span>Только различия</span>
                    </label>
                    <button className="link-u" onClick={clear} type="button">Очистить сравнение</button>
                </div>

                <div className="cmp-scroll">
                    <table className="cmp" style={{ '--n': items.length }}>
                        <thead>
                            <tr>
                                <th scope="col"><span className="sr">Характеристика</span></th>
                                {cols.map(c => {
                                    const { entry: i, product: p, variant, sim } = c
                                    const img = imgSrc(variant?.images?.[0]?.path || p?.variants?.find(v => v.images?.length)?.images?.[0]?.path || i.image)
                                    return (
                                        <th scope="col" key={i.key}>
                                            <div className="cmp-h">
                                                <button className="cmp-rm" onClick={() => remove(i.key)} aria-label={`Убрать ${i.title}`} type="button">×</button>
                                                <Link href={`/product/${i.slug}${i.variantId ? `?variant=${i.variantId}${i.simTypeId ? `&sim=${i.simTypeId}` : ''}` : ''}`} className="cmp-im">
                                                    {img && <img src={img} alt={i.title} style={{ mixBlendMode: 'multiply' }} />}
                                                </Link>
                                                <Link href={`/product/${i.slug}${i.variantId ? `?variant=${i.variantId}${i.simTypeId ? `&sim=${i.simTypeId}` : ''}` : ''}`} className="nm">{i.title}</Link>
                                                <PickupChoice compact />
                                                {p && (
                                                    <button className="btn btn-accent sm" onClick={() => handleAdd(c)} type="button">
                                                        {inCart(c) ? 'В корзине' : 'В корзину'}
                                                    </button>
                                                )}
                                            </div>
                                        </th>
                                    )
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {loading && (
                                <tr><td colSpan={items.length + 1} style={{ color: 'var(--muted)' }}>Загружаем характеристики…</td></tr>
                            )}
                            {!loading && rows.map(r => (
                                <tr key={r.label} className={r.diff ? 'diff' : ''}>
                                    <th scope="row">{r.label}{r.diff && <i className="dmark" title="Отличается"></i>}</th>
                                    {r.vals.map((v, i) => <td key={i}>{v}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {items.length < 4 && (
                    <p className="muted">Можно добавить ещё {4 - items.length} — нажмите на значок сравнения в карточке товара.</p>
                )}
            </div>
        </>
    )
}
