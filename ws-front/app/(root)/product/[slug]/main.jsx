"use client"
import Link from 'next/link'
import ProductGallery from '../_components/product-gallery'
import { useProductStore } from '@/components/store/use-product'
import { useFavoritesStore, favKey } from '@/components/store/use-favorites'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { toastSaved, toastRemoved } from '@/lib/toast-saved'
import { formatColorName } from '@/lib/utils'
import { cheapestOffer, DOLYAMI, dolyamiTile, formatRub, halvaMonthly, payPrice, payTilePrice } from '@/lib/pricing'
import { DOLYAMI_BUY_LABEL, dolyamiCheckoutHref } from '@/lib/dolyami-checkout'
import useDolyamiQuote, { dolyamiQuoteLine } from '@/lib/use-dolyami-quote'
import usePayConfig from '@/lib/use-pay-config'
import { pickInitial } from '@/lib/product-select'
import { sortedMemoryNames, formatMemory, formatDiagonal } from '@/lib/format-spec'
import AccArt from '@/components/shared/acc-art'
import { useHelp } from '@/components/store/use-help'
import { useCompareStore, MAX_COMPARE, compareKey } from '@/components/store/use-compare'
import { useModelStrore } from '@/components/store/use-model'
import { useBrandStrore } from '@/components/store/use-brand'
import { useUpsellStore } from '@/components/store/use-upsell'
import { useSpecialOrder } from '@/components/store/use-special-order'
import ProductReviews, { RateLine, useProductFeedback } from '@/components/shared/product-reviews'
import useSiteSetting, { SO_DEFAULT } from '@/lib/use-site-setting'
import { isPhoneProduct } from '@/lib/cart-actions'
import BundleBlock from '@/components/shared/bundle-block'
import { PickupBox } from '@/components/shared/pickup-note'
import SvcList from '@/components/shared/svc-list'
import { useServicesStore } from '@/components/store/use-services'
import { servicesFor } from '@/lib/cart-utils'
import { cleanTitle } from '@/lib/titles'
import { ecom, ecomProduct } from '@/components/helpers/metrika'
import { catHref } from '@/lib/sections'

// the variant record the page works with: the chosen memory variant plus the chosen SIM row and its final price
const buildSelectedVariant = (variant, simType) => {
   if (!variant) return null;

   const finalPrice =
      simType?.price !== undefined && simType?.price !== null
         ? Number(simType.price) || 0
         : Number(variant.price) || 0;

   return {
      ...variant,
      selectedSimType: simType || null,
      finalPrice,
   };
};

import { useStores } from '@/components/shared/stores-provider'

const Main = ({ data: item, initialVariantId, initialSimId }) => {
   const { points: stores } = useStores()
   const pickupAddresses = stores.filter(p => p.active).map(p => p.address).join(' или ')
   const [isInitial, setIsInitial] = useState(true);
   // the server renders the page with the same variant the browser starts with (colour, memory, SIM, photos, price): no empty first paint
   const [init] = useState(() => pickInitial(item, { variantId: initialVariantId, simId: initialSimId }));
   const { addProduct, removeProduct, findProductInCart, selectedProducts } = useProductStore()
   const [isLoading, setIsLoading] = useState(false);
   const [selectedColor, setSelectedColor] = useState(init.color)
   const [selectedMemory, setSelectedMemory] = useState(init.memory)
   const [selectedSimType, setSelectedSimType] = useState(init.sim) // ✅ YANGI: Tanlangan simType
   const router = useRouter()
   const [open, setOpen] = useState(false)
   const [activeImages, setActiveImages] = useState(init.images)
   const [selectedDiagonal, setSelectedDiagonal] = useState(null)
   const [selectedSize, setSelectedSize] = useState(null)
   const [selectedVariant, setSelectedVariant] = useState(() => buildSelectedVariant(init.memory, init.sim)); // ✅ yangi

   const { setOpen: setHelpOpen } = useHelp()
   const so = useSiteSetting('so', SO_DEFAULT)
   const feedback = useProductFeedback(String(item?.slug || '').split('?')[0])
   const soPrepay = Number(so.prepay).toLocaleString('ru-RU')
   const soWhat = () => [cleanTitle(item?.title), formatMemory(selectedMemory?.memory?.name), selectedColor ? formatColorName(selectedColor.name) : '', selectedSimType?.simType?.name].filter(Boolean).join(' · ')
   const cmpKey = compareKey(item?.id, selectedMemory?.id, selectedSimType?.simTypeId)
   const inCompare = useCompareStore((s) => s.items.some((p) => p.key === cmpKey))
   const toggleCompare = useCompareStore((s) => s.toggle)
   const [cmpMounted, setCmpMounted] = useState(false)
   useEffect(() => setCmpMounted(true), [])
   const likeKey = favKey(item?.id, selectedMemory?.id, selectedSimType?.simTypeId)
   const liked = useFavoritesStore((s) => s.items.some((p) => p.key === likeKey))
   const toggleFav = useFavoritesStore((s) => s.toggle)
   const urlSelRef = useRef(null) // variant/sim from ?variant=&sim= until applied

   const { id, setId: setModelId } = useModelStrore()
   const { id: brandId, setId: setBrandId } = useBrandStrore()

   // ✅ Product variantlaridan unique colorlar olish
   const colors = Array.from(
      new Map(
         item.variants
            ?.filter(v => v.color && v.colorId) // faqat color mavjud bo'lgan variantlar
            .map(v => [v.color.id, v.color])   // id bo'yicha unikal qilish
      ).values()
   ) || [];

   // ✅ Tanlangan color bo'yicha memory variantlarini olish
   const memoryVariants = item.variants?.filter(v =>
      v.colorId === selectedColor?.id
   ) || [];

   // ✅ Tanlangan memory uchun available simTypes'ni olish
   const availableSimTypes = selectedMemory?.simTypes || [];

   // ✅ Images larni tanlangan rang bo'yicha o'zgartirish funksiyasi
   const getImagesForSelectedColor = () => {
      if (!item?.variants || item.variants.length === 0) {
         return [];
      }

      // Agar rang tanlangan bo'lsa, o'sha rangdagi variantning rasmlarini olish
      if (selectedColor?.id) {
         const selectedVariant = item.variants.find(v =>
            v.colorId === selectedColor.id
         );
         if (selectedVariant?.images && selectedVariant.images.length > 0) {
            return selectedVariant.images;
         }
      }

      // Agar rang tanlanmagan bo'lsa yoki tanlangan rangda rasmlar bo'lmasa,
      // birinchi variantning rasmlarini olish
      const firstVariant = item.variants[0];
      if (firstVariant?.images && firstVariant.images.length > 0) {
         return firstVariant.images;
      }

      return [];
   };

   const getVariantMinPrice = (variant) => {
      if (!variant?.isAvailable) return Infinity;

      // simTypes bor bo‘lsa
      if (variant.simTypes?.length) {
         const prices = variant.simTypes
            .map(s => Number(s.price))
            .filter(p => p > 0);

         if (prices.length) return Math.min(...prices);
      }

      // fallback
      const base = Number(variant.price);
      return base > 0 ? base : Infinity;
   };

   const getCheapestVariant = (item) => {
      if (!item?.variants?.length) return null;

      return item.variants.reduce((min, current) => {
         const currentPrice = getVariantMinPrice(current);
         const minPrice = getVariantMinPrice(min);

         return currentPrice < minPrice ? current : min;
      });
   };

   const getCheapestSimType = (simTypes = []) => {
      const valid = simTypes
         .map(s => ({
            ...s,
            price: Number(s.price)
         }))
         .filter(s => s.price > 0); // ❗ 0 ni tashlaymiz

      if (!valid.length) return null;

      return valid.reduce((min, curr) =>
         curr.price < min.price ? curr : min
      );
   };

   // ✅ Dastlabki color, memory, simType va images ni o'rnatish
   useEffect(() => {
      if (!item?.variants?.length) return;

      // Catalog cards link here with ?variant=<id>&sim=<id>
      const q = new URLSearchParams(window.location.search);
      const urlVariant = item.variants.find(v => v.id === q.get('variant'));
      const cheapest = urlVariant || cheapestOffer(item)?.variant || getCheapestVariant(item);
      if (!cheapest) return;
      if (urlVariant) urlSelRef.current = { variantId: urlVariant.id, simId: q.get('sim') };

      setSelectedColor(cheapest.color);
      setSelectedMemory(cheapest);

      if (cheapest.simTypes?.length) {
         const cheapestSim = getCheapestSimType(cheapest.simTypes);
         setSelectedSimType(cheapestSim);
      }

      setActiveImages(cheapest.images || []);

      setIsInitial(false); // 🔥 MUHIM
   }, [item]);

   // ✅ Tanlangan rang o'zgarganda images larni yangilash
   useEffect(() => {
      if (isInitial) return; // ❗ defaultni buzmasin

      setActiveImages(getImagesForSelectedColor());

      if (selectedColor?.id) {
         // 🔥 BU YERNI O‘ZGARTIRAMIZ
         const urlVariant = urlSelRef.current
            ? item.variants?.find(v => v.id === urlSelRef.current.variantId && v.colorId === selectedColor.id)
            : null;
         // in stock first; a colour that is only available to order still gets its cheapest priced variant
         const cheapestForColor = urlVariant || cheapestOffer({ categoryId: item.categoryId, variants: item.variants?.filter(v => v.colorId === selectedColor.id) })?.variant || null;

         if (cheapestForColor) {
            setSelectedMemory(cheapestForColor);

            if (cheapestForColor.simTypes?.length) {
               const cheapestSim = getCheapestSimType(cheapestForColor.simTypes);
               setSelectedSimType(cheapestSim);
               // setSelectedSimType(cheapestSim);
            } else {
               setSelectedSimType(null);
            }
         } else {
            setSelectedMemory(null);
            setSelectedSimType(null);
         }
      }
   }, [selectedColor]);

   // ✅ Tanlangan memory o'zgarganda simType ni qayta o'rnatish
   useEffect(() => {
      const pending = urlSelRef.current;
      if (pending && selectedMemory?.id === pending.variantId) {
         urlSelRef.current = null;
         const urlSim = selectedMemory.simTypes?.find(s => s.simTypeId === pending.simId);
         if (urlSim) {
            setSelectedSimType(urlSim);
            return;
         }
      }
      const cheapestSim = getCheapestSimType(selectedMemory?.simTypes);
      setSelectedSimType(cheapestSim);
   }, [selectedMemory]);

   // ✅ Tanlangan variantga mos productni topish (simType bilan)
   const getSelectedVariant = () => {
      if (!selectedMemory) return null;

      return {
         ...selectedMemory,
         selectedSimType: selectedSimType,
         finalPrice: getPriceForSelectedVariant()
      };
   };

   const isSmartwatch = item?.category?.id == 6;

   // ✅ Smartwatch uchun: Diagonal bo'yicha count olish
   const productInCart = findProductInCart(
      item.id,
      isSmartwatch ? null : selectedMemory?.memoryId,
      isSmartwatch ? null : selectedSimType?.simTypeId,
      isSmartwatch ? selectedMemory?.diagonal : null
   );
   const count = productInCart?.count ?? 0;
   const svcSelected = useServicesStore(s => s.selected)
   const toggleSvc = useServicesStore(s => s.toggle)

   // ✅ Tanlangan simType bo'yicha narxni olish
   const getPriceForSelectedVariant = () => {
      if (!selectedMemory) return 0;

      if (selectedSimType && selectedSimType.price) {
         // Agar simType uchun maxsus narx bo'lsa
         return selectedSimType.price;
      }

      // Aks holda asosiy variant narxi
      return selectedMemory.price || 0;
   };

   // ✅ Narxlarni hisoblash
   const currentPrice = getPriceForSelectedVariant();
   const currentOldPrice = selectedMemory?.oldPrice;
   const totalWithVat = Math.round(currentPrice * 1.05);

   // ✅ Cartga qo'shish
   const handleAddToCart = () => {
      if (!selectedColor || !selectedMemory) {
         toast.error("Пожалуйста, выберите цвет и память");
         return;
      }

      if (!isVariantAvailable(selectedMemory)) {
         toast.error("Этот вариант временно недоступен");
         return;
      }

      const variantToAdd = getSelectedVariant();
      if (selectedSimType) {
         addProduct(item, variantToAdd, selectedColor, selectedSimType);
      } else {
         addProduct(item, variantToAdd);

      }
      if (isPhoneProduct(item)) {
         useUpsellStore.getState().show({ product: item, variant: variantToAdd, color: selectedColor, sim: selectedSimType || variantToAdd?.simTypes?.[0] || null });
         return;
      }
      toast.success("Товар добавлен в корзину!");
   };

   // phone for the "Комплект" block: add silently (the block shows its own toast)
   const addPhoneForBundle = () => {
      if (!selectedColor || !selectedMemory || !isVariantAvailable(selectedMemory)) {
         toast.error("Выберите доступный цвет и память");
         return false;
      }
      const variantToAdd = getSelectedVariant();
      if (selectedSimType) addProduct(item, variantToAdd, selectedColor, selectedSimType);
      else addProduct(item, variantToAdd);
      return true;
   };

   // ✅ Cartdan olib tashlash// ✅ Remove from cart - smartwatch uchun
   const handleRemoveUniversal = () => {
      const catId = item?.category?.id;

      if (catId == 6) {
         return removeProduct(item.id, null, null, selectedMemory?.diagonal);
      }

      if (catId == 1 || catId == 2) {
         return removeProduct(item.id, selectedMemory?.id, selectedSimType?.simTypeId, null);
      }

      if (catId == 3) {
         return removeProduct(item.id, selectedMemory?.id, null, null);
      }

      // ✅ oddiy category
      return removeProduct(item.id);
   };

   // ✅ Favorites ga qo'shish
   const handleAddToFavorites = () => {
      const added = toggleFav({ key: likeKey, id: item.id, slug: item.slug, variantId: selectedMemory?.id || null, simTypeId: selectedSimType?.simTypeId || null })
      added ? toastSaved(router.push) : toastRemoved();
   };

   // ✅ Variant mavjudligini tekshirish
   const isVariantAvailable = (variant) => {
      return variant?.isAvailable !== false;
   };

   // ✅ Color tanlash
   const handleColorSelect = (color) => {
      setSelectedColor(color);
   };

   // ✅ Memory tanlash
   const handleMemorySelect = (variant) => {
      if (!isVariantAvailable(variant)) {
         toast.error("Этот вариант временно недоступен");
         return;
      }
      setSelectedMemory(variant);
   };

   // ✅ SimType tanlash
   const handleSimTypeSelect = (simType) => {
      setSelectedSimType(simType);
   };

   // Memory variantlarini kichikdan kattaga tartiblash
   const sortedMemoryVariants = memoryVariants.sort((a, b) => {
      const toGB = (memoryName) => {
         const [numStr, unit] = memoryName.split(" ");
         const num = parseFloat(numStr);
         if (unit === "Тб") return num * 1024;
         return num;
      };

      const aSize = toGB(a.memory.name);
      const bSize = toGB(b.memory.name);

      return aSize - bSize;
   });

   // const getCount = (selectedProducts, productId, variantId, simTypeId, diagonal = null) => {
   //    if (!Array.isArray(selectedProducts)) return 0;

   //    const found = selectedProducts.find(p => {
   //       if (p.product.id !== productId) return false;

   //       const isSmartwatch = p.product.category?.id == 6;
   //       if (isSmartwatch) return p.selectedVariant?.diagonal === diagonal;

   //       const variantMatch = variantId ? p.selectedVariant?.id === variantId : true;

   //       // MUHIM: store’da sen p.selectedSimtype ishlatyapsan (lowercase t)
   //       // simTypeId ni esa qaysi field bilan saqlayotganingga mos qil:
   //       const simMatch = simTypeId ? (p.selectedSimtype?.simTypeId === simTypeId) : true;

   //       return variantMatch && simMatch;
   //    });

   //    return found?.count ?? 0;
   // };

   const getCount = (
      selectedProducts,
      productId,
      variantId = null,      // ✅ selectedVariant.id (rang+memory)
      simTypeId = null,      // ✅ faqat smartphone/planshet
      diagonal = null        // ✅ faqat smartwatch
   ) => {
      if (!Array.isArray(selectedProducts)) return 0;

      const found = selectedProducts.find(p => {
         if (String(p.product?.id) !== String(productId)) return false;

         const catId = p.product?.category?.id;

         // ✅ Smartwatch: diagonal bilan
         if (catId == 6) {
            return variantId
               ? String(p.selectedVariant?.id) === String(variantId)
               : false;
         }

         // ✅ Oddiy category (aksessuar, naushnik, dyson, audio, kamera...)
         // Agar variant umuman yo‘q bo‘lsa — faqat productId yetadi
         if (!p.selectedVariant?.id) return true;

         // ✅ Variant bor category (smartphone/planshet/laptop...)
         const variantMatch = variantId
            ? String(p.selectedVariant?.id) === String(variantId)
            : true;

         // simType faqat 1-2 kategoriyalarda kerak
         if (catId == 1 || catId == 2) {
            const storedSimTypeId = p.selectedSimtype?.simTypeId ?? p.selectedSimtype?.simType?.id;
            const simMatch = simTypeId
               ? String(storedSimTypeId) === String(simTypeId)
               : true;

            return variantMatch && simMatch;
         }

         // laptop (3) va boshqa variantli categorylarda simType shart emas
         return variantMatch;
      });

      return found?.count ?? 0;
   };

   // const getProductCount = () => {
   //    if (isSmartwatch) {
   //       return getCount(
   //          selectedProducts,
   //          item.id,
   //          null, // memoryId
   //          null, // simTypeId
   //          selectedMemory?.diagonal // ✅ diagonal parametri
   //       );
   //    } else {
   //       return getCount(
   //          selectedProducts,
   //          item.id,
   //          selectedMemory?.memoryId,
   //          selectedSimType?.simTypeId,
   //          null // diagonal
   //       );
   //    }
   // };

   const getProductCount = () => {
      const catId = item?.category?.id;

      // smartwatch
      if (catId == 6) {
         return getCount(selectedProducts, item.id, null, null, selectedMemory?.diagonal);
      }

      // smartphone/planshet
      if (catId == 1 || catId == 2) {
         return getCount(selectedProducts, item.id, selectedMemory?.id, selectedSimType?.simTypeId, null);
      }

      // laptop (3): variant bor, sim yo‘q
      if (catId == 3) {
         return getCount(selectedProducts, item.id, selectedMemory?.id, null, null);
      }

      // ✅ aksessuar va boshqa oddiy category: faqat productId
      return getCount(selectedProducts, item.id);
   };


   useEffect(() => {
      if (item?.category?.id == 6 && item?.variants?.length > 0) {
         // Birinchi variantni tanlash
         const firstVariant = item.variants[0];

         // Diyagonal va size ni o'rnatish
         setSelectedDiagonal(firstVariant?.diagonal);
         setSelectedSize(firstVariant?.size);

         // Memory variantini o'rnatish
         setSelectedMemory(firstVariant);
      }
   }, [item]);

   useEffect(() => {
      // smartwatch bo‘lsa ham, oddiy product bo‘lsa ham — asosiy "variant" bu selectedMemory
      setSelectedVariant(buildSelectedVariant(selectedMemory, selectedSimType));
   }, [selectedMemory, selectedSimType]);


   const catId = item?.category?.id
   const useVariantCart = catId == 6 || catId < 3
   const brandName = (typeof item?.brand === 'object' ? item?.brand?.name : item?.brand) || ''
   const colorName = formatColorName(selectedColor?.name)

   const inStock = !!(selectedVariant?.isAvailable && (selectedVariant?.price > 0 ? true : (selectedVariant?.selectedSimType && selectedVariant?.selectedSimType?.price > 0)))
   const isUsed = item?.isBt || /^б\s*\/?\s*у\s+/i.test(item?.title || '')
   const hasPrice = currentPrice > 0

   // payment-method prices: one formula for the whole site (lib/pricing.js)
   const PAY = usePayConfig()
   // «Долями»: the price is the server's (markup by category); the link opens a one-item checkout, the cart is not touched
   const dolyamiHref = hasPrice ? dolyamiCheckoutHref(item, selectedMemory, selectedSimType) : null
   const dolyami = useDolyamiQuote(
      [dolyamiQuoteLine({ product: item, selectedVariant: selectedMemory, selectedSimtype: selectedSimType, count: 1 })],
      hasPrice && !!selectedMemory?.id && PAY.some(m => m.k === DOLYAMI),
      currentPrice
   )
   const tilePrice = (k) => (k === DOLYAMI ? (dolyami.total !== null ? dolyamiTile(dolyami.total) : dolyami.error ? 'уточняется' : 'считаем…') : payTilePrice(currentPrice, k))
   const rub = formatRub
   const monthly = halvaMonthly

   const variantPrice = (v) => {
      const p = getVariantMinPrice(v)
      return p === Infinity ? 0 : p
   }

   const discountPct = currentOldPrice && currentPrice > 0 && currentOldPrice > currentPrice
      ? Math.round((1 - currentPrice / currentOldPrice) * 100)
      : 0

   const simNote = (name) => (/^e-?sim$/i.test((name || '').trim())
      ? 'Только eSIM: физической SIM-карты нет, номер подключается электронно.'
      : /sim\s*\+\s*e-?sim/i.test(name || '')
         ? 'Физическая nano-SIM и eSIM: можно вставить обычную карту.'
         : '')

   // Cart controls (same variant rules as before)
   const isInCart = count > 0
   const cartAdd = () => handleAddToCart()
   const cartDisabled = !selectedMemory || (useVariantCart && !inStock)

   const buyNow = () => {
      if (!isInCart) {
         if (cartDisabled) return
         handleAddToCart()
      }
      router.push('/cart')
   }

   // a payment tile: put the device in the cart and open the checkout with this method chosen
   const buyWith = (k) => {
      if (k === DOLYAMI && dolyamiHref) { router.push(dolyamiHref); return }
      if (!isInCart) {
         if (cartDisabled) return
         handleAddToCart()
      }
      router.push(`/checkout?pay=${encodeURIComponent(k)}`)
   }

   const scrollTo = (id) => {
      const el = document.getElementById(id)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
   }

   const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)))
   const specRows = [
      ['Тип', item?.type],
      ['Бренд', brandName],
      ['Модель', item?.model?.name],
      ['Класс', item?.class],
      ['Линейка', item?.line],
      ['Серия', item?.series],
      ['Операционная система', item?.system],
      ['Версия операционной системы', item?.version],
      ['Диагональ', formatDiagonal(item?.diagonal)],
      ['Размеры', item?.size],
      ['Тип экрана', item?.screenType],
      ['Разрешение', item?.resolution],
      ['Частота обновления экрана', item?.refreshRate],
      ['Плотность пикселей', item?.density],
      ['Максимальная яркость экрана', item?.brightness],
      ['Стекло', item?.glass],
      // the data holds the feature name itself («Always On Display») as the value: show it as a yes
      ['Always On Display', /^\s*(always[\s-]*on([\s-]*display)?|aod|да|есть|true|yes)\s*$/i.test(String(item?.aod ?? '')) ? 'Есть' : item?.aod],
      ['Процессор', item?.processor],
      ['Аккумулятор', item?.akb],
      ['Встроенная память', sortedMemoryNames((item?.variants || []).map(v => v.memory?.name)).join(', ')],
      ['SIM-карта', uniq((item?.variants || []).flatMap(v => (v.simTypes || []).map(s => s.simType?.name))).join(' / ')],
      ['Цвета', uniq(colors.map(c => formatColorName(c.name))).join(', ')],
   ].filter(r => r[1])

   const descParts = [selectedVariant?.description, item?.description]
      .filter(Boolean)
      .flatMap(t => String(t).split(/\r?\n\s*\r?\n|\r?\n/))
      .map(t => t.trim())
      .filter((t, i, a) => t && a.indexOf(t) === i) // the variant and the product may carry the same text

   const tabs = [
      ['p-spec', 'Характеристики'],
      ['p-desc', 'Описание'],
      ['p-war', 'Гарантия'],
      ['p-dlv', 'Доставка и возврат'],
      ['p-rev', `Отзывы${feedback.reviews.length ? ' ' + feedback.reviews.length : ''}`],
      ['p-qa', `Вопросы${feedback.questions.length ? ' ' + feedback.questions.length : ''}`],
   ]

   const galleryCaption = [colorName, formatMemory(selectedMemory?.memory?.name), selectedSimType?.simType?.name].filter(Boolean).join(' · ')
   const galleryLabel = item?.isHit ? 'Хит' : (item?.isNew ? 'Новинка' : '')

   // Metrika e-commerce: the product card was opened
   useEffect(() => { if (!item?.id) return; const o = cheapestOffer(item); ecom.detail({ ...ecomProduct(item, o?.variant, null, o?.sim, 1), price: o?.price || 0 }) }, [item?.id]) // eslint-disable-line react-hooks/exhaustive-deps

   const ctaRef = useRef(null)
   useEffect(() => {
      document.body.setAttribute('data-page', 'product')
      let obs
      if (typeof IntersectionObserver !== 'undefined' && ctaRef.current) {
         obs = new IntersectionObserver((en) => {
            document.body.classList.toggle('buy-out', !en[0].isIntersecting && en[0].boundingClientRect.top < 0)
         })
         obs.observe(ctaRef.current)
      }
      return () => {
         obs && obs.disconnect()
         document.body.classList.remove('buy-out')
         document.body.removeAttribute('data-page')
      }
   }, [selectedMemory, selectedSimType, hasPrice])

   const heart = (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>
   )
   const bars = (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 20V10M12 20V4M18 20v-7" /></svg>
   )
   const check = (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
   )
   const icon = (d, extra) => (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}{extra}</svg>
   )

   return (
      <>
         <section className="page-head">
            <div className="wrap">
               <div className="crumbs">
                  <Link href="/">Главная</Link>
                  <span>/</span>
                  <Link href="/catalog">Каталог</Link>
                  {item?.category?.slug && (
                     <>
                        <span>/</span>
                        <Link
                           href={catHref(item.category.slug)}
                           onClick={() => { setBrandId(null); setModelId(null) }}
                        >{item.category.name}</Link>
                     </>
                  )}
               </div>
               <h1>{cleanTitle(item?.title)}</h1>
            </div>
         </section>

         <div className="wrap page-body">
            <div className="pdp">
               <ProductGallery
                  images={activeImages}
                  title={cleanTitle(item?.title)}
                  caption={galleryCaption}
                  label={galleryLabel}
                  isNew={!!item?.isNew && !item?.isHit}
                  art={item?._static && !item?.variants?.[0]?.images?.length ? <AccArt sub={item._sub} size={300} /> : null}
               />

               <div className="info">
                  <div className="p-top"><span className="brand">{brandName || 'Whale'}</span><RateLine reviews={feedback.reviews} loaded={feedback.loaded} /></div>

                  {inStock
                     ? <span className="instock" style={{ color: 'var(--muted)' }}><i></i>В наличии</span>
                     : <span className="instock so"><i></i>Под заказ · 3–4 дня</span>}

                  <PickupBox isUsed={isUsed} telegramProduct={soWhat()} />

                  {colors.length > 0 && (
                     <div className="opt">
                        <span className="opt-l">Цвет: <b>{colorName}</b></span>
                        {colors.length > 1 && (
                           <div className="sw" role="group" aria-label="Цвет">
                              {colors.map((color) => {
                                 const on = selectedColor?.id === color.id
                                 const nm = formatColorName(color.name)
                                 return (
                                    <button
                                       key={color.id}
                                       type="button"
                                       className="swb lg"
                                       aria-pressed={on}
                                       aria-label={nm}
                                       title={nm}
                                       onClick={() => handleColorSelect(color)}
                                    >
                                       <i style={{ background: color.hex }}></i>
                                    </button>
                                 )
                              })}
                           </div>
                        )}
                     </div>
                  )}

                  {catId < 4 && selectedColor && sortedMemoryVariants.length > 0 && (
                     <div className="opt">
                        <span className="opt-l">Память</span>
                        <div className="mm" role="group" aria-label="Память">
                           {sortedMemoryVariants.map((variant) => {
                              const on = selectedMemory?.id === variant.id
                              const ok = isVariantAvailable(variant)
                              const pr = variantPrice(variant)
                              return (
                                 <button
                                    key={variant.id}
                                    type="button"
                                    className={`mmb lg${ok ? '' : ' alt'}`}
                                    aria-pressed={on}
                                    title={ok ? undefined : 'Нет в наличии'}
                                    onClick={() => ok && handleMemorySelect(variant)}
                                 >
                                    <b>{formatMemory(variant.memory?.name)}</b>
                                    <span>{ok && pr > 0 ? rub(pr) : 'нет в наличии'}</span>
                                 </button>
                              )
                           })}
                        </div>
                     </div>
                  )}

                  {catId == 6 && selectedColor && memoryVariants.length > 0 && (
                     <div className="opt">
                        <span className="opt-l">Вариант</span>
                        <div className="mm" role="group" aria-label="Вариант">
                           {memoryVariants.map((variant) => {
                              const on = selectedMemory?.id === variant.id
                              const ok = isVariantAvailable(variant)
                              return (
                                 <button
                                    key={variant.id}
                                    type="button"
                                    className={`mmb lg${ok ? '' : ' alt'}`}
                                    aria-pressed={on}
                                    onClick={() => ok && handleMemorySelect(variant)}
                                 >
                                    <b>{variant?.diagonal}</b>
                                    <span>{[variant?.size && `Размер: ${variant.size}`, variant?.price > 0 && rub(variant.price)].filter(Boolean).join(' · ')}</span>
                                 </button>
                              )
                           })}
                        </div>
                     </div>
                  )}

                  {(catId == 1 || catId == 2) && availableSimTypes.length > 0 && selectedMemory && (
                     <div className="opt">
                        <span className="opt-l">SIM-карта</span>
                        <div className="mm" role="group" aria-label="SIM-карта">
                           {availableSimTypes.map((simType) => {
                              const on = selectedSimType?.simTypeId === simType.simTypeId
                              return (
                                 <button
                                    key={simType.simTypeId}
                                    type="button"
                                    className="mmb lg"
                                    aria-pressed={on}
                                    onClick={() => handleSimTypeSelect(simType)}
                                 >
                                    <b>{simType.simType?.name}</b>
                                    <span>{simType.price > 0 ? rub(simType.price) : 'нет в наличии'}</span>
                                 </button>
                              )
                           })}
                        </div>
                        {simNote(selectedSimType?.simType?.name) && (
                           <span style={{ fontSize: 13, color: 'var(--muted)' }}>{simNote(selectedSimType?.simType?.name)}</span>
                        )}
                     </div>
                  )}

                  {!inStock && (
                     <div className="so-tag">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 7l9-4 9 4v10l-9 4-9-4z" /><path d="M3 7l9 4 9-4M12 11v10" /></svg>
                        <span><b>Под заказ</b> — привезём за {so.days} после предоплаты {soPrepay} ₽</span>
                     </div>
                  )}

                  {hasPrice ? (
                     <>
                        <div className="pdp-price">
                           <span className="price">{rub(currentPrice)}</span>
                           {discountPct > 0 && (
                              <>
                                 <span className="old">{rub(currentOldPrice)}</span>
                                 <span className="disc">−{discountPct}%</span>
                              </>
                           )}
                           <span className="cashnote">наличными*</span>
                        </div>
                        <p className="price-note">*Цена указана с учетом скидки за наличный расчет. Стоимость товара может меняться в течение дня — актуальную информацию по товару уточняйте у наших менеджеров перед оформлением заказа.</p>
                        <div className="paylist">
                           {PAY.map((o) => (
                              <button key={o.k} type="button" onClick={() => buyWith(o.k)} disabled={cartDisabled && !isInCart} aria-label={`Оформить: ${o.n}, ${tilePrice(o.k)}`}>
                                 <span>{o.n}{o.m && o.k !== 'halva' && o.k !== DOLYAMI ? <> <small>+{o.m}%</small></> : null}</span>
                                 <b>{tilePrice(o.k)}</b>
                              </button>
                           ))}
                        </div>
                     </>
                  ) : (
                     <div className="pdp-price"><span className="price" style={{ fontSize: 24, color: 'var(--muted)' }}>Цена не указана</span></div>
                  )}

                  {!inStock && (
                     <div className="so-box">
                        <b>Этого варианта сейчас нет в магазине</b>
                        <span>Привезём под заказ за <b>{so.days}</b> после предоплаты <b>{soPrepay} ₽</b>. Предоплата входит в стоимость устройства. Менеджер свяжется, подтвердит цену и пришлёт реквизиты.</span>
                     </div>
                  )}

                  <div className="cta-row" ref={ctaRef}>
                     {inStock || !useVariantCart ? (
                        <>
                           <button type="button" className="btn btn-accent" onClick={buyNow} disabled={cartDisabled && !isInCart}>Купить сейчас</button>
                           {isInCart ? (
                              <button type="button" className="btn btn-ink" onClick={() => router.push('/cart')}>{check}В корзине</button>
                           ) : (
                              <button type="button" className="btn btn-line" onClick={cartAdd} disabled={cartDisabled}>В корзину</button>
                           )}
                        </>
                     ) : (
                        hasPrice
                           ? <button type="button" className="btn btn-accent" onClick={() => useSpecialOrder.getState().show(soWhat(), currentPrice)}>Заказать с предоплатой {soPrepay} ₽</button>
                           : <button type="button" className="btn btn-accent" onClick={() => setHelpOpen(true)}>Узнать цену</button>
                     )}
                  </div>

                  {dolyamiHref && PAY.some(m => m.k === DOLYAMI) && (
                     <div className="cta-row">
                        <Link prefetch={false} href={dolyamiHref} className="btn btn-line">{DOLYAMI_BUY_LABEL}</Link>
                     </div>
                  )}

                  {!item?._static && <div className="cta-row sm two">
                     <button type="button" className="btn btn-line ico" onClick={handleAddToFavorites} aria-pressed={cmpMounted && liked}>
                        {heart}{cmpMounted && liked ? 'В избранном' : 'В избранное'}
                     </button>
                     <button
                        type="button"
                        className="btn btn-line ico"
                        aria-pressed={cmpMounted && inCompare}
                        onClick={() => {
                           const ok = toggleCompare({ key: cmpKey, id: item.id, slug: item.slug, variantId: selectedMemory?.id || null, simTypeId: selectedSimType?.simTypeId || null, title: [item.title, selectedMemory?.memory?.name?.toUpperCase(), colorName, selectedSimType?.simType?.name].filter(Boolean).join(' '), image: activeImages?.[0]?.path || null })
                           if (!ok) toast.error(`В сравнении уже ${MAX_COMPARE} товара — уберите один`)
                        }}
                     >{bars}{cmpMounted && inCompare ? 'В сравнении' : 'Сравнить'}</button>
                  </div>}

                  <ul className="facts">
                     <li>{icon(<><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="1.8" /><circle cx="17" cy="18" r="1.8" /></>)}{inStock ? <span><b>Сегодня по Санкт-Петербургу</b> — курьер от 690 ₽, по России — СДЭК</span> : <span><b>{so.days} + курьер по Санкт-Петербургу</b> — в день поступления, от 690 ₽; по России — СДЭК</span>}</li>
                     <li>{icon(<><path d="M12 21s-6-5.3-6-11a6 6 0 0 1 12 0c0 5.7-6 11-6 11z" /><circle cx="12" cy="10" r="2.2" /></>)}{inStock ? <span><b>Самовывоз из магазина</b> — {pickupAddresses ? pickupAddresses + ', бесплатно' : 'временно недоступен'}</span> : <span><b>{so.days} + самовывоз</b> — {pickupAddresses ? pickupAddresses + ', бесплатно' : 'временно недоступен'}</span>}</li>
                     <li>{icon(<><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>)}<span><b>Гарантия 1 год</b> и собственный сервисный центр · <Link href="/warranty" className="link-u" style={{ fontSize: 'inherit', fontWeight: 500 }}>условия</Link></span></li>
                  </ul>

                  {hasPrice && (
                     <div className="box">
                        <div className="box-row"><b style={{ fontSize: 18 }}>Халва 0-0-36</b><span className="monthly"><span className="t">0 ₽ взнос · 36 мес</span></span></div>
                        <span style={{ color: 'var(--muted)' }}><b style={{ color: 'var(--ink)' }}>{rub(monthly(currentPrice))}</b> в месяц × 36 месяцев, цена в рассрочку {rub(payPrice(currentPrice, 'halva'))}</span>
                     </div>
                  )}

                  {catId == 1 && (
                     <div className="box" style={{ background: 'var(--ink)', color: '#fff' }}>
                        <div className="box-row"><b style={{ fontSize: 18 }}>Хотите дешевле?</b><span style={{ color: 'var(--sky)' }}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 9h13l-3-3M20 15H7l3 3" /></svg></span></div>
                        <span style={{ color: 'var(--muted)' }}>Сдайте старый смартфон в трейд-ин — его стоимость зачтём в покупку.</span>
                        <Link href="/trade-in" className="btn btn-white" style={{ alignSelf: 'flex-start', minHeight: 44 }}>Оценить мой телефон</Link>
                     </div>
                  )}
               </div>
            </div>

            {isPhoneProduct(item) && (
               <BundleBlock product={item} phonePrice={currentPrice} phoneInCart={count > 0} addPhone={addPhoneForBundle} />
            )}

            {isPhoneProduct(item) && currentPrice > 0 && (
               <section className="psec" id="p-svc">
                  <div className="ps-h">
                     <div>
                        <span className="eyebrow">Сервис при покупке</span>
                        <h2>Гарантия и настройка</h2>
                     </div>
                     <Link href="/cart" className="link-u">Выбранное — в корзине</Link>
                  </div>
                  <SvcList list={servicesFor([{ product: item }])} deviceTotal={currentPrice} selected={svcSelected} onToggle={toggleSvc} />
               </section>
            )}

            <nav className="ptabs" aria-label="Разделы товара">
               {tabs.map(([id, label]) => (
                  <button key={id} type="button" onClick={() => scrollTo(id)}>{label}</button>
               ))}
            </nav>

            <div className="psecs">
               <section className="psec" id="p-spec">
                  <h2>Характеристики</h2>
                  <dl className="spec">
                     {specRows.map(([k, v]) => (
                        <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                     ))}
                  </dl>
                  <p className="fine-n">Данные производителя. Перед покупкой уточните комплектацию у консультанта.</p>
               </section>

               <section className="psec" id="p-desc">
                  <h2>Описание</h2>
                  {descParts.length > 0
                     ? descParts.map((t, i) => <p key={i}>{t}</p>)
                     : <p>{cleanTitle(item?.title)} — оригинальное устройство, проверяем перед продажей и даём гарантию 1 год.</p>}
               </section>

               <section className="psec half" id="p-war">
                  <h2>Гарантия</h2>
                  <p>1 год на технику, 1 месяц на аксессуары. Ремонт по гарантии — до 45 дней, в нашем сервисном центре или авторизованном сервисе.</p>
                  <Link href="/warranty" className="link-u">Условия гарантии</Link>
               </section>

               <section className="psec half" id="p-dlv">
                  <h2>Доставка и возврат</h2>
                  <p>{inStock ? 'Курьер по Санкт-Петербургу — в день заказа, от 690 ₽.' : `Товара нет в наличии: привезём под заказ за ${so.days}, затем курьер по Санкт-Петербургу — в день поступления, от 690 ₽.`} {pickupAddresses ? 'Самовывоз — бесплатно.' : 'Самовывоз временно недоступен.'} По России — СДЭК и Почта России. Возврат — по закону о защите прав потребителей.</p>
                  <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                     <Link href="/delivery" className="link-u">Доставка и оплата</Link>
                     <Link href="/returns" className="link-u">Возврат</Link>
                  </div>
               </section>

               <ProductReviews item={item} feedback={feedback} />
            </div>
         </div>

         <div className="m-buy">
            <div>
               <b className="price" style={{ fontSize: 22 }}>{hasPrice ? rub(currentPrice) : '—'}</b>
               <small>{inStock ? (hasPrice ? `${rub(monthly(currentPrice))}/мес с Халвой` : '') : `Под заказ · ${so.days}`}</small>
            </div>
            {inStock || !useVariantCart ? (
               <button type="button" className="btn btn-accent" onClick={isInCart ? () => router.push('/cart') : cartAdd} disabled={cartDisabled && !isInCart}>
                  {isInCart ? 'В корзине' : 'В корзину'}
               </button>
            ) : (
               hasPrice
                  ? <button type="button" className="btn btn-accent" onClick={() => useSpecialOrder.getState().show(soWhat(), currentPrice)}>Заказать</button>
                  : <button type="button" className="btn btn-accent" onClick={() => setHelpOpen(true)}>Узнать цену</button>
            )}
         </div>

      </>
   )
}

export default Main
