"use client"
import PickupChoice from '@/components/shared/pickup-choice'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { axiosClient, NEXT_PUBLIC_URL } from '@/http/axios'
import { useProductStore } from '@/components/store/use-product'
import { useServicesStore } from '@/components/store/use-services'
import { useFavoritesStore, favKey } from '@/components/store/use-favorites'
import ProductCart from '@/components/shared/product-cart'
import { svcPrice } from '@/lib/services-data'
import { dlvCost } from '@/lib/site-services'
import { useSvcList, useDlvMap } from '@/lib/use-site-lists'
import SvcList from '@/components/shared/svc-list'
import PromoBox from '@/components/shared/promo-box'
import { usePromoStore } from '@/components/store/use-promo'
import { AccThumb } from '@/components/shared/acc-art'
import { linePrice, rub, halvaMonthly, plural, lineLabel, lineImage, deviceSum, isPhoneOrTablet, servicesFor } from '@/lib/cart-utils'
import { cleanTitle } from '@/lib/titles'
import { refreshCartLines } from '@/lib/refresh-cart'

const WRENCH = (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.4-.6-.6-2.4z" /></svg>
)
const ARROW = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
)
const X = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
)

const CartPage = () => {
    const router = useRouter()
    const { selectedProducts, incLine, decLine, removeLine, replaceLines } = useProductStore()
    const svcSelected = useServicesStore(s => s.selected)
    const toggleSvc = useServicesStore(s => s.toggle)
    const removeSvc = useServicesStore(s => s.remove)
    const favItems = useFavoritesStore(s => s.items)
    const toggleFav = useFavoritesStore(s => s.toggle)

    const [mounted, setMounted] = useState(false)
    const SVC = useSvcList()
    const DLV = useDlvMap()
    useEffect(() => setMounted(true), [])

    // the cart is kept in the browser: prices of lines added days ago are refreshed from the shop when the cart opens
    const [priceNote, setPriceNote] = useState('')
    const refreshed = React.useRef(false)
    useEffect(() => {
        if (!mounted || refreshed.current || !selectedProducts.length) return
        refreshed.current = true
        refreshCartLines(useProductStore.getState().selectedProducts).then(r => {
            if (r.changes.length) replaceLines(r.lines)
            const parts = []
            if (r.changes.length) parts.push(`Цены обновились: ${r.changes.map(c => `${cleanTitle(c.title)} ${rub(c.from)} → ${rub(c.to)}`).join('; ')}.`)
            if (r.problems.length) parts.push(`Нет в наличии: ${r.problems.map(p => cleanTitle(p.title)).join(', ')}.`)
            setPriceNote(parts.join(' '))
        }).catch(() => { })
    }, [mounted, selectedProducts.length]) // eslint-disable-line

    const lines = mounted ? selectedProducts : []
    const count = lines.reduce((a, l) => a + (l.count || 0), 0)
    const total = lines.reduce((a, l) => a + linePrice(l) * (l.count || 0), 0)
    const devTotal = deviceSum(lines)
    const svcList = servicesFor(lines, SVC)
    const chosen = SVC.filter(x => svcSelected[x.k] && (!x.ipad || svcList.includes(x)))
    const svcTotal = chosen.reduce((a, x) => a + svcPrice(x, devTotal), 0)
    const applied = usePromoStore(s => s.applied)
    const promoOff = mounted && applied ? applied.discount : 0
    const showServices = lines.some(isPhoneOrTablet)
    const phone = lines.find(l => (l.product?.category?.id ?? l.product?.categoryId) == 1)?.product

    // recommended accessories
    const [acc, setAcc] = useState([])
    useEffect(() => {
        axiosClient.get('/product/category/slug/aksessuary/1/12').then(r => setAcc(r.data?.data || [])).catch(() => { })
    }, [])
    const inCartIds = new Set(lines.map(l => l.product?.id))
    const rec = acc.filter(p => !inCartIds.has(p.id)).slice(0, 4)

    const moveToFav = (line, index) => {
        const entry = {
            key: favKey(line.product.id, line.selectedVariant?.id, line.selectedSimtype?.simTypeId),
            id: line.product.id,
            slug: String(line.product.slug || '').split('?')[0],
            variantId: line.selectedVariant?.id || null,
            simTypeId: line.selectedSimtype?.simTypeId || null,
        }
        if (!favItems.some(f => f.key === entry.key)) toggleFav(entry)
        removeLine(index)
        toast('Перенесли в избранное', { action: { label: 'Избранное', onClick: () => router.push('/favorites') } })
    }

    const header = (sub) => (
        <section className="page-head">
            <div className="wrap">
                <div className="crumbs">
                    <Link href="/">Главная</Link>
                    <span>/</span>
                    <span>Корзина</span>
                </div>
                <h1>Корзина</h1>
                {sub}
            </div>
        </section>
    )

    if (!mounted) return header(null)

    if (!lines.length) {
        return (
            <>
                {header(null)}
                <div className="wrap page-body">
                    <div className="empty">
                        <h3>В корзине пока пусто</h3>
                        <p>Добавьте товары из каталога — например, новый iPhone 18 Pro.</p>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                            <Link href="/catalog" className="btn btn-accent">Перейти в каталог</Link>
                            <Link href="/product/apple-iphone-18-pro" className="btn btn-line">iPhone 18 Pro</Link>
                        </div>
                    </div>
                </div>
            </>
        )
    }

    return (
        <>
            {header(<span style={{ color: 'var(--ink-muted)' }}>{count} {plural(count, ['товар', 'товара', 'товаров'])}</span>)}

            <div className="wrap page-body">
                <div className="cart-layout">
                    <div className="cart-items">
                        {priceNote && <p className="fine" role="status" style={{ color: '#B3261E', margin: 0 }}>{priceNote}</p>}
                        {lines.map((l, i) => {
                            const p = l.product
                            const pr = linePrice(l)
                            const img = lineImage(l)
                            const liked = favItems.some(f => f.key === favKey(p.id, l.selectedVariant?.id, l.selectedSimtype?.simTypeId))
                            const hex = l.selectedColor?.hex || l.selectedVariant?.color?.hex
                            return (
                                <div className="ci" key={`${p.id}-${l.selectedVariant?.id}-${l.selectedSimtype?.simTypeId}-${i}`}>
                                    <Link href={`/product/${p.slug}`} className="th" aria-label={cleanTitle(p.title)} style={{ border: 0, cursor: 'pointer' }}>
                                        {img ? <img src={img.startsWith('http') ? img : `${NEXT_PUBLIC_URL}/${img.replace(/^\//, '')}`} alt="" style={{ mixBlendMode: 'multiply' }} /> : (p._static && <AccThumb a={p} size={90} />)}
                                    </Link>
                                    <div className="mid">
                                        <Link href={`/product/${p.slug}`} className="nm" style={{ fontWeight: 600, fontSize: 17 }}>{cleanTitle(p.title)}</Link>
                                        <PickupChoice compact />
                                        <span style={{ fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                                            {hex && <i style={{ width: 12, height: 12, borderRadius: 6, background: hex, boxShadow: 'inset 0 0 0 1px rgba(11,18,32,.2)' }}></i>}
                                            {lineLabel(l)}
                                        </span>
                                        {pr > 0 && <span style={{ color: 'var(--muted)', fontSize: 14 }}>от {rub(halvaMonthly(pr))}/мес с Халвой</span>}
                                        <div className="ci-acts">
                                            <button type="button" onClick={() => moveToFav(l, i)}>{liked ? 'В избранном' : 'Перенести в избранное'}</button>
                                            <button type="button" onClick={() => removeLine(i)}>Удалить</button>
                                        </div>
                                    </div>
                                    <div className="qty">
                                        <button type="button" onClick={() => decLine(i)} aria-label="Меньше">−</button>
                                        <span>{l.count}</span>
                                        <button type="button" onClick={() => incLine(i)} aria-label="Больше">+</button>
                                    </div>
                                    <b className="price" style={{ fontSize: 22, minWidth: 120, textAlign: 'right' }}>{rub(pr * l.count)}</b>
                                </div>
                            )
                        })}

                        {showServices && (
                            <section className="box setup-cart">
                                <div className="box-row">
                                    <b style={{ fontSize: 18 }}>Настроим устройство для вас</b>
                                    <span className="muted" style={{ fontSize: 14 }}>пока вы ждёте в магазине или до доставки</span>
                                </div>
                                <SvcList list={svcList} deviceTotal={devTotal} selected={svcSelected} onToggle={toggleSvc} />
                            </section>
                        )}

                        <div className="box" style={{ background: 'var(--accent-soft)' }}>
                            <div className="box-row">
                                <b>Есть старый смартфон?</b>
                                <Link href="/trade-in" className="link-u" style={{ color: 'var(--accent-ink)' }}>Оценить в трейд-ин</Link>
                            </div>
                            <span style={{ color: 'var(--muted)' }}>Его стоимость можно зачесть в этот заказ.</span>
                        </div>
                    </div>

                    <div className="summary">
                        <b style={{ fontSize: 22, letterSpacing: '-.02em' }}>Ваш заказ</b>
                        <div className="sum-row" style={{ color: 'var(--muted)' }}><span>Товары, {count} шт. (наличными)</span><span>{rub(total)}</span></div>
                        {chosen.map(x => (
                            <div className="sum-row svc-row" style={{ color: 'var(--muted)' }} key={x.k}>
                                <span>{x.n}</span>
                                <span>
                                    {svcPrice(x, devTotal) ? rub(svcPrice(x, devTotal)) : '0 ₽'}
                                    <button type="button" className="co-rm" onClick={() => removeSvc(x.k)} aria-label={`Убрать услугу: ${x.n}`} title="Убрать услугу">{X}</button>
                                </span>
                            </div>
                        ))}
                        {promoOff > 0 && <div className="sum-row" style={{ color: 'var(--muted)' }}><span>Промокод {applied.code}</span><span>−{rub(promoOff)}</span></div>}
                        <div className="sum-row" style={{ color: 'var(--muted)' }}><span>Самовывоз</span><span>Бесплатно</span></div>
                        <small className="muted">Магазин для самовывоза можно выбрать при оформлении заказа.</small>
                        <div className="sum-row" style={{ color: 'var(--muted)' }}><span>Курьер по СПб</span><span>{dlvCost(DLV.courier || Object.values(DLV)[0])}</span></div>
                        <PromoBox sum={total} />
                        <div className="sum-row" style={{ alignItems: 'baseline', borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                            <span>Итого</span>
                            <span className="sum-total">{rub(total + svcTotal - promoOff)}</span>
                        </div>
                        <span className="fine">Итого — при оплате наличными.</span>
                        <Link href="/checkout" className="btn btn-accent">Перейти к оформлению {ARROW}</Link>
                    </div>
                </div>

                {rec.length > 0 && (
                    <section className="section" style={{ marginTop: 64, gap: 24 }}>
                        <div className="sec-head">
                            <div>
                                <span className="eyebrow">Аксессуары</span>
                                <h2 style={{ fontSize: 32 }}>{phone ? `С ${phone.title} берут` : 'Рекомендуем к заказу'}</h2>
                            </div>
                        </div>
                        <div className="grid-p">
                            {rec.map(p => <ProductCart key={p.id} item={p} />)}
                        </div>
                    </section>
                )}
            </div>
        </>
    )
}

export default CartPage
