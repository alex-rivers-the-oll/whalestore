"use client"
import PickupChoice from '@/components/shared/pickup-choice'
import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import CustomImage from './image'
import { useProductStore } from '../store/use-product'
import { useFavoritesStore, favKey } from '../store/use-favorites'
import { useRouter } from 'next/navigation'
import { toastSaved, toastRemoved } from '@/lib/toast-saved'
import { toast } from 'sonner'
import { useUpsellStore } from '../store/use-upsell'
import { isPhoneProduct } from '@/lib/cart-actions'
import { subOf } from '@/lib/accessories-data'
import AccArt from './acc-art'
import { NEXT_PUBLIC_URL } from "@/http/axios"
import { formatColorName } from '@/lib/utils'
import { useCompareStore, MAX_COMPARE, compareKey } from '../store/use-compare'
import { useSpecialOrder } from '../store/use-special-order'
import useSiteSetting, { SO_DEFAULT } from '@/lib/use-site-setting'
import { halvaMonthly } from '@/lib/pricing'
import DolyamiBuyLink from './dolyami-buy-link'
import { dolyamiCheckoutHref } from '@/lib/dolyami-checkout'
import usePayConfig from '@/lib/use-pay-config'
import { formatMemory, formatDiagonal, memoryGb } from '@/lib/format-spec'
import { cleanTitle } from '@/lib/titles'

export default function ProductCardV2({ product }) {
    if (!product) return null;
    const router = useRouter()

    const { addProduct, removeProduct, selectedProducts } = useProductStore()

    // 1. Extract unique colors from variants
    const colors = useMemo(() => {
        const map = new Map()
        const variants = product.variants || []
        variants.forEach(v => {
            if (v?.color && v.color.id && !map.has(v.color.id)) {
                map.set(v.color.id, {
                    id: v.color.id,
                    name: formatColorName(v.color.name) || '',
                    hex: v.color.hex || '#CCCCCC'
                })
            }
        })
        return Array.from(map.values())
    }, [product.variants])

    // 2. Extract unique memories from variants
    const memories = useMemo(() => {
        const map = new Map()
        const variants = product.variants || []
        variants.forEach(v => {
            if (v?.memory && v.memory.id && v.memory.name && v.memory.name.trim() !== '') {
                if (!map.has(v.memory.id)) {
                    map.set(v.memory.id, {
                        id: v.memory.id,
                        name: formatMemory(v.memory.name)
                    })
                }
            }
        })
        const list = Array.from(map.values())
        // ascending by real size (128 ГБ, 256 ГБ, 512 ГБ, 1 ТБ, 2 ТБ)
        list.sort((a, b) => memoryGb(a.name) - memoryGb(b.name))
        return list
    }, [product.variants])

    // 3. Find initial cheapest available variant
    const initialVariant = useMemo(() => {
        const variants = product.variants || []
        if (!variants.length) return null

        let best = variants[0]
        let minP = Infinity

        for (const v of variants) {
            let p = Number(v.price)
            if (v.simTypes?.length) {
                const sp = v.simTypes.map(s => Number(s.price)).filter(n => n > 0)
                if (sp.length) p = Math.min(...sp)
            }
            if (p > 0 && p < minP && v.isAvailable) {
                minP = p
                best = v
            }
        }
        return best
    }, [product.variants])

    const [selectedColorId, setSelectedColorId] = useState(initialVariant?.color?.id || colors[0]?.id || null)
    const [selectedMemoryId, setSelectedMemoryId] = useState(initialVariant?.memory?.id || memories[0]?.id || null)

    // 4. Find active variant based on selectedColorId & selectedMemoryId
    const activeVariant = useMemo(() => {
        const variants = product.variants || []
        if (!variants.length) return null

        // Exact match
        let match = variants.find(v => 
            (selectedColorId ? v.color?.id === selectedColorId : true) &&
            (selectedMemoryId ? v.memory?.id === selectedMemoryId : true)
        )
        if (match) return match

        // Match color only
        match = variants.find(v => v.color?.id === selectedColorId)
        if (match) return match

        // Match memory only
        match = variants.find(v => v.memory?.id === selectedMemoryId)
        if (match) return match

        return variants[0]
    }, [product.variants, selectedColorId, selectedMemoryId])

    // 5. Active color object
    const selectedColor = useMemo(() => {
        return colors.find(c => c.id === selectedColorId) || activeVariant?.color || null
    }, [colors, selectedColorId, activeVariant])

    // 6. Check memory availability for currently selected color
    const isMemoryAvailable = (memId) => {
        return (product.variants || []).some(v => 
            v.memory?.id === memId && 
            (selectedColorId ? v.color?.id === selectedColorId : true) &&
            v.isAvailable
        )
    }

    // 7. Calculate price
    const currentPrice = useMemo(() => {
        if (!activeVariant) return Number(product.price) || 0
        let p = Number(activeVariant.price) || 0
        if (activeVariant.simTypes?.length) {
            const valid = activeVariant.simTypes.map(s => Number(s.price)).filter(n => n > 0)
            if (valid.length) p = Math.min(...valid)
        }
        return p || Number(product.price) || 0
    }, [activeVariant, product.price])

    // the SIM row whose price the card shows (the cheapest priced one) — «Купить долями» opens exactly it
    const buySim = (activeVariant?.simTypes || []).reduce((best, s) => Number(s.price) > 0 && (!best || Number(s.price) < Number(best.price)) ? s : best, null)

    const payCfg = usePayConfig()
    const monthlyPrice = useMemo(() => halvaMonthly(currentPrice), [currentPrice, payCfg]) // eslint-disable-line react-hooks/exhaustive-deps

    // Format currency
    const formatRub = (n) => (n || 0).toLocaleString('ru-RU') + ' ₽'

    // 8. Find image for active variant / color
    const activeImage = useMemo(() => {
        // Try active variant images
        if (activeVariant?.images?.length) return activeVariant.images[0]
        // Try any variant with selectedColorId
        const colorVariant = (product.variants || []).find(v => v.color?.id === selectedColorId && v.images?.length)
        if (colorVariant?.images?.length) return colorVariant.images[0]
        // Fallback to first available variant image
        for (const v of (product.variants || [])) {
            if (v.images?.length) return v.images[0]
        }
        // Fallback to product.images
        if (product.images?.length) return product.images[0]
        return null
    }, [activeVariant, selectedColorId, product.variants, product.images])

    // the product page opens with the colour / memory picked on the card (works for every category: phones, watches, accessories …)
    const productHref = `/product/${product.slug}${activeVariant?.id && (product.variants || []).length > 1 && !product._static ? `?variant=${encodeURIComponent(activeVariant.id)}` : ''}`

    // 9. Short specs line (.sh): diagonal · screen type · refresh rate (no series / class)
    const shortSpecs = useMemo(() => {
        const parts = [
            formatDiagonal(product.diagonal),
            String(product.screenType || '').trim(),
            String(product.refreshRate || '').trim()
        ].filter(Boolean)
        return parts.slice(0, 3).join(' · ')
    }, [product])

    // 10. In Cart status
    const inCart = useMemo(() => {
        return (selectedProducts || []).some(p => 
            p.product?.id === product.id &&
            (activeVariant ? (p.selectedVariant?.id === activeVariant.id || p.selectedVariant?.memoryId === activeVariant.memoryId) : true) &&
            (selectedColorId ? (p.selectedColor?.id === selectedColorId || p.selectedVariant?.colorId === selectedColorId) : true)
        )
    }, [selectedProducts, product.id, activeVariant, selectedColorId])

    // 11. Favorite status
    const favSim = activeVariant?.simTypes?.[0] || null
    const likeKey = favKey(product.id, activeVariant?.id, favSim?.simTypeId)
    const liked = useFavoritesStore((s) => s.items.some((p) => p.key === likeKey))
    const toggleFav = useFavoritesStore((s) => s.toggle)
    const [likeMounted, setLikeMounted] = useState(false)
    React.useEffect(() => setLikeMounted(true), [])
    const isFav = likeMounted && liked

    // Compare: the variant currently shown on the card (not the whole product)
    const cmpSim = activeVariant?.simTypes?.[0] || null
    const cmpKey = compareKey(product.id, activeVariant?.id, cmpSim?.simTypeId)
    const inCompare = useCompareStore((s) => s.items.some((p) => p.key === cmpKey))
    const toggleCompare = useCompareStore((s) => s.toggle)
    const [cmpMounted, setCmpMounted] = useState(false)
    React.useEffect(() => setCmpMounted(true), [])
    const cmpOn = cmpMounted && inCompare
    const handleCompare = (e) => {
        e.preventDefault()
        e.stopPropagation()
        const title = [cleanTitle(product.title || product.name), formatMemory(activeVariant?.memory?.name), formatColorName(activeVariant?.color?.name), cmpSim?.simType?.name].filter(Boolean).join(' ')
        const ok = toggleCompare({ key: cmpKey, id: product.id, slug: product.slug, variantId: activeVariant?.id || null, simTypeId: cmpSim?.simTypeId || null, title, image: activeImage?.path || null })
        if (!ok) toast.error(`В сравнении уже ${MAX_COMPARE} товара — уберите один`)
    }

    // active variant not in stock → "Под заказ" (v2.html): cube button + special-order sheet
    const soOn = !!activeVariant && activeVariant.isAvailable === false && currentPrice > 0
    const so = useSiteSetting('so', SO_DEFAULT)
    const orderLabel = [cleanTitle(product.title || product.name), formatMemory(activeVariant?.memory?.name), formatColorName(activeVariant?.color?.name), activeVariant?.simTypes?.[0]?.simType?.name].filter(Boolean).join(' · ')

    // Cart actions
    const handleToggleCart = (e) => {
        e.preventDefault()
        e.stopPropagation()

        if (!activeVariant) {
            toast.error('Товар временно недоступен')
            return
        }

        if (inCart) {
            removeProduct(product.id, activeVariant.id, null, selectedColor?.id)
            toast.info('Товар удалён из корзины')
        } else {
            const selectedSim = activeVariant.simTypes?.[0] || null
            addProduct(product, activeVariant, selectedColor, selectedSim)
            if (isPhoneProduct(product)) {
                useUpsellStore.getState().show({ product, variant: activeVariant, color: selectedColor, sim: selectedSim })
                return
            }
            toast.success('Товар добавлен в корзину')
        }
    }

    const handleToggleFav = (e) => {
        e.preventDefault()
        e.stopPropagation()
        const added = toggleFav({ key: likeKey, id: product.id, slug: product.slug, variantId: activeVariant?.id || null, simTypeId: favSim?.simTypeId || null })
        added ? toastSaved(router.push) : toastRemoved()
    }

    // Smart brand detection
    const brandName = useMemo(() => {
        if (typeof product.brand === 'object' && product.brand?.name) return product.brand.name;
        if (typeof product.brand === 'string' && product.brand.trim()) return product.brand.trim();
        const t = (product.title || product.name || '').toLowerCase();
        if (t.includes('iphone') || t.includes('apple') || t.includes('ipad') || t.includes('macbook')) return 'Apple';
        if (t.includes('samsung') || t.includes('galaxy')) return 'Samsung';
        if (t.includes('xiaomi') || t.includes('redmi') || t.includes('poco')) return 'Xiaomi';
        if (t.includes('pixel') || t.includes('google')) return 'Google';
        if (t.includes('honor')) return 'Honor';
        if (t.includes('realme')) return 'Realme';
        return '';
    }, [product.brand, product.title, product.name]);

    const rawTitle = cleanTitle(product.title || product.name);
    const displayTitle = useMemo(() => {
        if (!rawTitle) return '';
        if (brandName) {
            return rawTitle.replace(new RegExp(`^${brandName}\\s+`, 'i'), '').trim();
        }
        return rawTitle;
    }, [rawTitle, brandName]);

    // Is phone category
    const isAcc = !!product._static || product.category?.slug === 'aksessuary' || product.categoryId === 4 || product.category?.id === 4
    // a title with the word iPhone is not a phone when it is a case / glass / cable…
    const isPhone = !isAcc && (product.categoryId === 1 || product.category?.id === 1 || /iphone|galaxy|pixel|xiaomi/i.test(product.title || ''));

    return (
        <article className="card">
            <div className="ph-w">
                <Link href={productHref} className="ph" aria-label={cleanTitle(product.title)}>
                    <span 
                        className="pimg" 
                        style={{ 
                            position: 'relative', 
                            width: '100%', 
                            height: '100%', 
                            minHeight: '213px', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center', 
                            padding: '12px',
                            overflow: 'hidden'
                        }}
                    >
                        {product._static && !activeImage ? (
                            <AccArt sub={product._sub} size={150} />
                        ) : activeImage ? (
                            <CustomImage
                                image={`${NEXT_PUBLIC_URL}/${activeImage.path}`}
                                title={cleanTitle(product.title)}
                                fill
                                className="!object-contain !object-center p-2"
                                style={{ mixBlendMode: 'multiply' }}
                                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                            />
                        ) : (
                            <img 
                                src="https://via.placeholder.com/170" 
                                alt={cleanTitle(product.title)} 
                                style={{ maxHeight: '213px', objectFit: 'contain', mixBlendMode: 'multiply' }} 
                            />
                        )}
                    </span>
                    {product.isHit && <span className="lbl new">Хит</span>}
                    {product.isNew && !product.isHit && <span className="lbl new">Новинка</span>}
                </Link>

                {!product._static && <button
                    className="fav"
                    onClick={handleToggleFav}
                    aria-pressed={isFav}
                    aria-label={isFav ? "Убрать из избранного" : "В избранное"}
                    type="button"
                >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill={isFav ? "var(--accent)" : "none"} stroke={isFav ? "var(--accent)" : "currentColor"} strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />
                    </svg>
                </button>}

                {!product._static && <button type="button" className="cmp-b" onClick={handleCompare} aria-pressed={cmpOn} aria-label={cmpOn ? 'Убрать из сравнения' : 'Добавить к сравнению'} title="Сравнить">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M6 20V10M12 20V4M18 20v-7" />
                    </svg>
                </button>}
            </div>

            <div className="body">
                <span className="brand">{brandName}</span>

                <Link href={productHref} className="nm">
                    {displayTitle}
                </Link>
                <PickupChoice compact />

                {shortSpecs && <div className="sh">{shortSpecs}</div>}

                {/* Color swatches */}
                {colors.length > 0 && (
                    <div className="sw" role="group" aria-label="Цвет">
                        {colors.map(c => (
                            <button
                                key={c.id}
                                className="swb"
                                aria-pressed={selectedColorId === c.id}
                                aria-label={c.name}
                                title={c.name}
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault()
                                    setSelectedColorId(c.id)
                                }}
                            >
                                <i style={{ background: c.hex }}></i>
                            </button>
                        ))}
                        {selectedColor?.name && (
                            <span className="vtxt">{formatColorName(selectedColor.name)}</span>
                        )}
                    </div>
                )}

                {/* Memory buttons */}
                {memories.length > 0 && (
                    <div className="mm" role="group" aria-label="Память">
                        {memories.map(m => {
                            const isAvail = isMemoryAvailable(m.id)
                            const isPressed = selectedMemoryId === m.id
                            return (
                                <button
                                    key={m.id}
                                    className={`mmb ${!isAvail ? 'alt' : ''}`}
                                    aria-pressed={isPressed}
                                    title={!isAvail ? "В этом цвете нет — переключим цвет" : m.name}
                                    type="button"
                                    onClick={(e) => {
                                        e.preventDefault()
                                        setSelectedMemoryId(m.id)
                                    }}
                                >
                                    {m.name}
                                </button>
                            )
                        })}
                    </div>
                )}

                {/* Price and Cart row */}
                <div className="row-price">
                    <span className="price">{formatRub(currentPrice)}</span>
                    {soOn ? (
                        <button className="add so" type="button" aria-label="Заказать с предоплатой" title="Заказать с предоплатой" onClick={(e) => { e.preventDefault(); e.stopPropagation(); useSpecialOrder.getState().show(orderLabel, currentPrice) }}>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></svg>
                        </button>
                    ) : (
                    <button
                        className={`add ${inCart ? 'in' : ''}`}
                        onClick={handleToggleCart}
                        aria-label={inCart ? "Уже в корзине" : "В корзину"}
                        type="button"
                    >
                        {inCart ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M5 12l5 5 9-10" />
                            </svg>
                        ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <path d="M12 5v14M5 12h14" />
                            </svg>
                        )}
                    </button>
                    )}
                </div>

                {soOn ? (
                    <div className="cardprice so-cp">{so.days} · предоплата {Number(so.prepay).toLocaleString('ru-RU')} ₽</div>
                ) : (
                    <>
                {/* Monthly instalment */}
                <div className="monthly">
                    <span className="t">0-0-36</span>
                    <span>{formatRub(monthlyPrice)}/мес</span>
                    <span className="m">с Халвой</span>
                </div>
                <DolyamiBuyLink href={dolyamiCheckoutHref(product, activeVariant, buySim)} title={cleanTitle(product.title || product.name)} />
                    </>
                )}

                {isAcc && subOf(product) === 'glass' && <div className="glass-note">Наклеим бесплатно в магазине</div>}

                {/* Trade-in link for phones */}
                {isPhone && (
                    <Link href="/trade-in" className="ti-link">
                        Дешевле с трейд-ином →
                    </Link>
                )}
            </div>
        </article>
    )
}
