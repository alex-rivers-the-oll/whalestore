"use client"
import PickupChoice from '@/components/shared/pickup-choice'
import React, { useState } from 'react'
import Saved, { CartMob, Saved2 } from './saved'
import { styles } from '../helpers/helpers'
import { useProductStore } from '../store/use-product'
import { useFavoritesStore, favKey } from '../store/use-favorites'
import { Minus, Plus } from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { useUpsellStore } from '../store/use-upsell'
import { isPhoneProduct } from '@/lib/cart-actions'
import TradeInModal, { useTradeInModal } from './TradeInForm'
import CustomImage from './image'
import { NEXT_PUBLIC_URL } from "@/http/axios"
import { formatColorName } from '@/lib/utils'
import { useCompareStore, MAX_COMPARE, compareKey } from '../store/use-compare'
import { useRouter } from 'next/navigation'
import { toastSaved, toastRemoved } from '@/lib/toast-saved'
import { useSpecialOrder } from '../store/use-special-order'
import useSiteSetting, { SO_DEFAULT } from '@/lib/use-site-setting'
import { halvaMonthly } from '@/lib/pricing'
import DolyamiBuyLink from './dolyami-buy-link'
import { dolyamiCheckoutHref } from '@/lib/dolyami-checkout'
import usePayConfig from '@/lib/use-pay-config'
import { formatDiagonal, formatMemory } from '@/lib/format-spec'
import { cleanTitle } from '@/lib/titles'

const ProductCart = ({ item }) => {
    const router = useRouter();
    const [isTradeInModalOpen, setIsTradeInModalOpen] = useState(false);
    const { open: openTradeInModal } = useTradeInModal();

    const { addProduct, removeProduct, selectedProducts, findProductInCart } = useProductStore()

    // ========== ✅ YANGI: Eng arzon variantni topish ==========
    const MIN_VALID_PRICE = 500;
    const CATEGORY_WITH_MIN_LIMIT = [1, 2];

    const getCheapestVariant = (item) => {
        const variants = item?.variants ?? [];
        if (!variants.length) return null;

        const useMinLimit = CATEGORY_WITH_MIN_LIMIT.includes(item.categoryId);

        let cheapestVariant = null;
        let cheapestPrice = Infinity;

        for (const variant of variants) {
            if (!variant?.isAvailable) continue;

            let variantPrice = null;
            let selectedSimtype = null;

            if (variant.simTypes?.length) {
                for (const sim of variant.simTypes) {
                    const price = Number(sim.price);
                    if (useMinLimit && price < MIN_VALID_PRICE) continue;
                    if (price <= 0) continue;

                    if (price < (variantPrice || Infinity)) {
                        variantPrice = price;
                        selectedSimtype = sim;
                    }
                }
            }

            if (variantPrice === null) {
                const basePrice = Number(variant.price);
                if (useMinLimit && basePrice < MIN_VALID_PRICE) continue;
                if (basePrice <= 0) continue;
                variantPrice = basePrice;
            }

            if (variantPrice < cheapestPrice) {
                cheapestPrice = variantPrice;
                cheapestVariant = {
                    variant: variant,
                    price: variantPrice,
                    selectedSimtype: selectedSimtype,
                    color: variant.color || null
                };
            }
        }

        if (cheapestVariant) return cheapestVariant;

        // nothing in stock: show the cheapest priced variant as "Под заказ" (v2.html)
        for (const variant of variants) {
            let price = null, sim = null;
            for (const s of (variant.simTypes || [])) {
                const p = Number(s.price);
                if (p > 0 && (!useMinLimit || p >= MIN_VALID_PRICE) && (price === null || p < price)) { price = p; sim = s; }
            }
            if (price === null) {
                const base = Number(variant.price);
                if (base > 0 && (!useMinLimit || base >= MIN_VALID_PRICE)) price = base;
            }
            if (price !== null && price < cheapestPrice) {
                cheapestPrice = price;
                cheapestVariant = { variant, price, selectedSimtype: sim, color: variant.color || null };
            }
        }
        return cheapestVariant;
    };

    const cheapestVariantData = getCheapestVariant(item);
    const cheapestVariant = cheapestVariantData?.variant || null;
    const cheapestSimtype = cheapestVariantData?.selectedSimtype || null;
    const cheapestColor = cheapestVariantData?.color || null;

    // ========== ✅ YANGI: Faqat eng arzon variantning rasmlari ==========
    const getCheapestVariantImages = () => {
        // Eng arzon variantning rasmlari
        if (cheapestVariant && cheapestVariant.images && cheapestVariant.images.length > 0) {
            return cheapestVariant.images;
        }

        // Agar variantda rasm bo'lmasa yoki tovar yo'q bo'lsa (cheapestVariant = null),
        // barcha variantlardan birinchi uchragan rasmlarni olamiz
        const allVariants = item?.variants ?? [];
        for (const v of allVariants) {
            if (v.images && v.images.length > 0) {
                return v.images;
            }
        }

        // Agar umuman rasm bo'lmasa
        return [];
    };

    // ========== ✅ YANGI: Barcha rasmlarni unique qilish ==========
    const getUniqueImages = (images) => {
        if (!images || images.length === 0) return [];

        return images.filter((image, index, self) =>
            index === self.findIndex((img) => img.path === image.path)
        );
    };

    // ✅ Faqat eng arzon variantning rasmlari
    const productImages = getUniqueImages(getCheapestVariantImages());

    // favorite = this exact variant (+ SIM), not the whole product
    const likeKey = favKey(item?.id, cheapestVariant?.id, cheapestSimtype?.simTypeId);
    const isLiked = useFavoritesStore((s) => s.items.some((p) => p.key === likeKey));
    const toggleLike = useFavoritesStore((s) => s.toggle);
    const [likeMounted, setLikeMounted] = useState(false);
    React.useEffect(() => setLikeMounted(true), []);
    const isInCart = likeMounted && isLiked;
    const simTypeId = cheapestSimtype?.simTypeId || cheapestSimtype?.simType?.id || null;
    const productInCart = findProductInCart(item.id, cheapestVariant?.memoryId, simTypeId, cheapestVariant?.diagonal, cheapestColor?.id);
    const count = productInCart?.count ?? 0;

    // ========== ✅ MIN PRICE (ko'rsatish uchun) ==========
    const getMinPrice = (item) => {
        const variants = item?.variants ?? [];
        if (!variants.length) return 0;

        const useMinLimit = CATEGORY_WITH_MIN_LIMIT.includes(item.categoryId);

        const prices = variants.flatMap((variant) => {
            if (!variant?.isAvailable) return [];

            if (variant.simTypes?.length) {
                const simPrices = variant.simTypes
                    .map((s) => Number(s.price))
                    .filter((p) => (useMinLimit ? p >= MIN_VALID_PRICE : p > 0));

                if (simPrices.length) return simPrices;
            }

            const basePrice = Number(variant.price);
            if (useMinLimit) {
                return basePrice >= MIN_VALID_PRICE ? [basePrice] : [];
            } else {
                return basePrice > 0 ? [basePrice] : [];
            }
        });

        return prices.length ? Math.min(...prices) : 0;
    };

    const minPrice = getMinPrice(item) || (cheapestVariantData && cheapestVariantData.variant?.isAvailable === false ? cheapestVariantData.price : 0);

    const discount = Math.max(
        ...((item?.variants ?? [])
            .map(v => Number(v?.discount))
            .filter(d => d > 0)),
        0
    );

    const oldPrice = discount > 0 && minPrice > 0
        ? Math.round(minPrice / (1 - discount / 100))
        : null;

    // ========== ✅ CART QO'SHISH FUNKSIYASI ==========
    const handleAddToCart = () => {
        if (!cheapestVariant) {
            toast.error('Товар временно недоступен');
            return;
        }

        addProduct(
            item,
            cheapestVariant,
            cheapestColor,
            cheapestSimtype
        );
        if (isPhoneProduct(item)) {
            useUpsellStore.getState().show({ product: item, variant: cheapestVariant, color: cheapestColor, sim: cheapestSimtype });
            return;
        }
        toast.success('Товар добавлен в корзину');
    };

    const handleRemoveFromCart = () => {
        if (!productInCart) return;

        const variantId = productInCart.selectedVariant?.id ??
            productInCart.selectedVariant?.memoryId ??
            null;

        const isSmartwatch = item?.category?.id == 6;
        const simTypeId = isSmartwatch ? null :
            (productInCart.selectedSimtype?.simTypeId ??
                productInCart.selectedSimtype?.simType?.id ??
                null);

        removeProduct(item.id, variantId, simTypeId, cheapestColor?.id);
    };

    const handleIncrement = () => {
        if (!productInCart) return;

        addProduct(
            item,
            productInCart.selectedVariant,
            productInCart.selectedColor,
            productInCart.selectedSimtype
        );
    };

    // Smart brand detection
    const brandName = React.useMemo(() => {
        if (typeof item?.brand === 'object' && item?.brand?.name) return item.brand.name;
        if (typeof item?.brand === 'string' && item.brand.trim()) return item.brand.trim();
        const t = (item?.title || '').toLowerCase();
        if (t.includes('iphone') || t.includes('apple') || t.includes('ipad') || t.includes('macbook')) return 'Apple';
        if (t.includes('samsung') || t.includes('galaxy')) return 'Samsung';
        if (t.includes('xiaomi') || t.includes('redmi') || t.includes('poco')) return 'Xiaomi';
        if (t.includes('pixel') || t.includes('google')) return 'Google';
        if (t.includes('dyson')) return 'Dyson';
        return '';
    }, [item?.brand, item?.title]);

    // Short specs line
    const shortSpecs = React.useMemo(() => {
        const parts = [
            formatDiagonal(item?.diagonal),
            item?.screenType || item?.resolution || '',
            item?.refreshRate || ''
        ].filter(Boolean);
        return parts.slice(0, 3).join(' · ');
    }, [item]);

    // Variant extra labels
    const colorDisplayName = formatColorName(cheapestColor?.name);

    const variantLabel = [
        formatMemory(cheapestVariant?.memory?.name),
        colorDisplayName,
        cheapestSimtype?.simType?.name || cheapestSimtype?.name
    ].filter(Boolean).join(' ');

    // a variable card (the general smartphone catalog): the model, not one of its variants
    const grouped = !!item?.isGrouped;
    const fullTitle = grouped ? cleanTitle(item?.title) : `${cleanTitle(item?.title)}${variantLabel ? ` ${variantLabel}` : ''}`;
    const groupColors = [];
    if (grouped) for (const v of item?.variants ?? []) if (v?.color?.name && !groupColors.some(c => c.name === v.color.name)) groupColors.push(v.color);
    const groupCount = item?.variantsCount || 0;
    const groupLabel = grouped && groupCount > 1 ? `${groupCount} ${groupCount % 10 === 1 && groupCount % 100 !== 11 ? 'вариант' : (groupCount % 10 >= 2 && groupCount % 10 <= 4 && (groupCount % 100 < 12 || groupCount % 100 > 14)) ? 'варианта' : 'вариантов'}` : '';

    const specsLine = [
        colorDisplayName,
        formatMemory(cheapestVariant?.memory?.name),
        cheapestSimtype?.simType?.name || cheapestSimtype?.name
    ].map(s => (s || '').trim()).filter(Boolean).join(' · ');

    const payCfg = usePayConfig();
    const monthlyPrice = React.useMemo(() => halvaMonthly(minPrice), [minPrice, payCfg]); // eslint-disable-line react-hooks/exhaustive-deps

    const isAvailable = cheapestVariant?.isAvailable !== false && minPrice > 0;
    const soOn = minPrice > 0 && !isAvailable
    const so = useSiteSetting('so', SO_DEFAULT)
    const orderLabel = `${cleanTitle(item?.title)}${variantLabel ? ` · ${variantLabel}` : ''}`

    // Compare (v2.html): up to 4 products, bar + /compare page
    const baseSlug = (item?.slug || '').split('?')[0];
    const cmpKey = compareKey(item?.id, cheapestVariant?.id, cheapestSimtype?.simTypeId);
    const inCompare = useCompareStore((s) => s.items.some((p) => p.key === cmpKey));
    const toggleCompare = useCompareStore((s) => s.toggle);
    const [cmpMounted, setCmpMounted] = useState(false);
    React.useEffect(() => setCmpMounted(true), []);
    const cmpOn = cmpMounted && inCompare;
    const handleCompare = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const ok = toggleCompare({ key: cmpKey, id: item.id, slug: baseSlug, variantId: cheapestVariant?.id || null, simTypeId: cheapestSimtype?.simTypeId || null, title: fullTitle, image: productImages[0]?.path || null });
        if (!ok) toast.error(`В сравнении уже ${MAX_COMPARE} товара — уберите один`);
    };

    return (
        <article className="card sku">
            <div className="ph-w">
                <Link href={`/product/${item?.slug}`} className="ph" aria-label={fullTitle}>
                    <span className="pimg" style={{ position: 'relative', width: '100%', height: '100%', minHeight: '213px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '12px', overflow: 'hidden' }}>
                        {productImages[0] ? (
                            <CustomImage
                                image={productImages[0]?.path?.startsWith('http') ? productImages[0].path : `${NEXT_PUBLIC_URL}/${(productImages[0]?.path || '').replace(/^\//, '')}`}
                                title={fullTitle}
                                fill
                                className="!object-contain !object-center p-2"
                                style={{ mixBlendMode: 'multiply' }}
                                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                            />
                        ) : (
                            <img src="/images/image.webp" alt={fullTitle} style={{ maxHeight: '213px', objectFit: 'contain', mixBlendMode: 'multiply' }} />
                        )}
                    </span>
                    {item?.isHit && <span className="lbl new">Хит</span>}
                    {item?.isNew && !item?.isHit && <span className="lbl new">Новинка</span>}
                    {discount > 0 && <span className="lbl sale">-{discount}%</span>}
                </Link>
                <button
                    className="fav"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const added = toggleLike({ key: likeKey, id: item.id, slug: (item.slug || '').split('?')[0], variantId: cheapestVariant?.id || null, simTypeId: cheapestSimtype?.simTypeId || null });
                        added ? toastSaved(router.push) : toastRemoved();
                    }}
                    aria-pressed={isInCart}
                    aria-label={isInCart ? "Убрать из избранного" : "В избранное"}
                    type="button"
                >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill={isInCart ? "var(--accent)" : "none"} stroke={isInCart ? "var(--accent)" : "currentColor"} strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
                </button>
                <button type="button" className="cmp-b" onClick={handleCompare} aria-pressed={cmpOn} aria-label={cmpOn ? 'Убрать из сравнения' : 'Добавить к сравнению'} title="Сравнить">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 20V10M12 20V4M18 20v-7" /></svg>
                </button>
            </div>

            <div className="body">
                <div className="c-top">
                    {brandName ? <span className="brand">{brandName}</span> : <span className="brand">Whale</span>}
                    <span className={`instock ${!isAvailable ? 'so' : ''}`}>
                        <i></i>{isAvailable ? 'В наличии' : 'Под заказ'}
                    </span>
                </div>

                <Link href={`/product/${item?.slug}`} className="nm">
                    {fullTitle}
                </Link>
                <PickupChoice compact />

                {/* Specs with color dot */}
                {grouped ? (
                    (groupColors.length > 0 || groupLabel) && (
                        <div className="specs">
                            {groupColors.slice(0, 6).map(c => <i key={c.name} title={formatColorName(c.name)} style={{ background: c.hex || '#dde2ea' }}></i>)}
                            {groupLabel && <span>{groupLabel}</span>}
                        </div>
                    )
                ) : specsLine && (
                    <div className="specs">
                        {cheapestColor?.hex && <i style={{ background: cheapestColor.hex }}></i>}
                        <span>{specsLine}</span>
                    </div>
                )}

                {shortSpecs && <div className="sh">{shortSpecs}</div>}

                <div className="row-price">
                    <span className="pr-w">
                        {minPrice > 0 ? (
                            <>
                                <span className="price">{grouped && groupCount > 1 ? 'от ' : ''}{minPrice.toLocaleString('ru-RU')} ₽</span>
                                {oldPrice && oldPrice > minPrice && (
                                    <span className="old">{oldPrice.toLocaleString('ru-RU')} ₽</span>
                                )}
                            </>
                        ) : (
                            <span className="price" style={{ fontSize: '15px', color: 'var(--muted)' }}>нет в наличии</span>
                        )}
                    </span>

                    {minPrice > 0 && !soOn && (
                        <button
                            className={`add ${count > 0 ? 'in' : ''}`}
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (grouped && groupCount > 1) {
                                    router.push(`/product/${item?.slug}`); // which variant to take is chosen on the product page
                                } else if (count > 0) {
                                    handleRemoveFromCart();
                                    toast.info('Товар удалён из корзины');
                                } else {
                                    handleAddToCart();
                                }
                            }}
                            aria-label={grouped && groupCount > 1 ? "Выбрать вариант" : count > 0 ? "Уже в корзине" : "В корзину"}
                            type="button"
                        >
                            {count > 0 ? (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
                            ) : (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                            )}
                        </button>
                    )}
                    {soOn && (
                        <button
                            className="add so"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); useSpecialOrder.getState().show(orderLabel, minPrice) }}
                            aria-label={`Заказать: ${fullTitle}`}
                            title="Заказать с предоплатой"
                            type="button"
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></svg>
                        </button>
                    )}
                </div>

                {soOn && <div className="cardprice so-cp">{so.days} · предоплата {Number(so.prepay).toLocaleString('ru-RU')} ₽</div>}
                {minPrice > 0 && !soOn && (
                    <div className="monthly">
                        <span className="t">0-0-36</span>
                        <span>{monthlyPrice.toLocaleString('ru-RU')} ₽/мес</span>
                        <span className="m">с Халвой</span>
                    </div>
                )}
                {minPrice > 0 && !soOn && <DolyamiBuyLink href={dolyamiCheckoutHref(item, cheapestVariant, cheapestSimtype)} title={fullTitle} />}
            </div>
        </article>
    )

}

export default ProductCart