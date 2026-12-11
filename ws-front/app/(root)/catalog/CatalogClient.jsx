"use client"
import { compareModels } from '@/lib/model-order';
import { cleanTitle } from '@/lib/titles';
import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react'
import Link from 'next/link'
import { MessageCircle, Phone, Send } from 'lucide-react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import ProductCart from '@/components/shared/product-cart'
import { formatMemory, formatDiagonal, memoryGb } from '@/lib/format-spec'
import { colorGroup } from '@/lib/color-group'
import { flattenProductsAll } from '@/components/helpers/helpers'
import CustomImage from '@/components/shared/image'
import { NEXT_PUBLIC_URL } from '@/http/axios'
import { formatColorName } from '@/lib/utils'
import SpecialOrderStrip from '@/components/shared/special-order-strip'
import { matchesQuery } from '@/lib/search-translate'
import useSiteSetting from '@/lib/use-site-setting'
import { TELEGRAM_CONTACT_URL } from '@/lib/site-links'
import { groupByProduct } from '@/lib/group-variants'
import { ASUB } from '@/lib/accessories-data'
import { useAccKinds } from '@/lib/use-acc-config'
import { visibleCategories, sectionBySlug, inSubgroup, CAT_ORDER } from '@/lib/sections'

function plural(n, forms) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 19) return forms[2];
    if (mod10 === 1) return forms[0];
    if (mod10 >= 2 && mod10 <= 4) return forms[1];
    return forms[2];
}

const GRID_ICON = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="4" y="4" width="7" height="7" rx="1.5"/>
        <rect x="13" y="4" width="7" height="7" rx="1.5"/>
        <rect x="4" y="13" width="7" height="7" rx="1.5"/>
        <rect x="13" y="13" width="7" height="7" rx="1.5"/>
    </svg>
);

const LIST_ICON = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <rect x="4" y="5" width="5" height="5" rx="1.2"/>
        <rect x="4" y="14" width="5" height="5" rx="1.2"/>
        <path d="M12 7h8M12 16h8"/>
    </svg>
);

// Clean model extractor
export function extractProductModel(p, modelMap = new Map()) {
    if (!p) return '';

    const normalizeModelStr = (str) => {
        if (!str) return '';
        let s = str
            .trim()
            .replace(/^Apple\s+/i, '')
            .replace(/^Samsung\s+/i, '')
            .replace(/\s+/g, ' ')
            .trim();
        s = s.replace(/\bultra\b/gi, 'Ultra');
        s = s.replace(/\bfe\b/gi, 'FE');
        s = s.replace(/\bpro max\b/gi, 'Pro Max');
        s = s.replace(/\bpro\b/gi, 'Pro');
        s = s.replace(/\bplus\b/gi, 'Plus');
        return s;
    };

    // 1. If product has modelId mapped
    if (p.modelId && modelMap.has(p.modelId)) {
        const raw = modelMap.get(p.modelId).name || '';
        return normalizeModelStr(raw);
    }

    let title = (p.title || '').trim();
    // Strip "Б/У" or "БУ" prefix and quotes
    title = title.replace(/^Б\s*\/\s*У\s+/i, '').replace(/^БУ\s+/i, '').replace(/^[«"]/i, '').replace(/[»"]$/i, '').trim();

    // iPhone match: e.g. "iPhone 18 Pro Max", "iPhone 17 Pro", "iPhone 16 Plus", "iPhone Air", "iPhone 16e", "iPhone 13 mini"
    let m = title.match(/iPhone\s*(\d+)?\s*(Pro\s*Max|Pro|Plus|Air|mini|e)?/i);
    if (m) {
        const gen = m[1] || '';
        const variant = m[2] ? ` ${m[2].replace(/\s+/g, ' ').trim()}` : '';
        return normalizeModelStr(`iPhone ${gen}${variant}`);
    }

    // Samsung Galaxy match
    m = title.match(/Samsung\s+Galaxy\s+([A-Za-z0-9\s+]+?)(?=\s+\d+[\/\s]|\s+\d+gb|\s*$)/i) ||
        title.match(/Samsung\s+([A-Za-z0-9\s+]+?)(?=\s+\d+[\/\s]|\s+\d+gb|\s*$)/i) ||
        title.match(/Galaxy\s+([A-Za-z0-9\s+]+?)(?=\s+\d+[\/\s]|\s+\d+gb|\s*$)/i);
    if (m) {
        let name = m[1].replace(/\b\d+\s*gb\b/i, '').replace(/\b\d+\/\d+\b/i, '').trim();
        if (!name.startsWith('Galaxy') && !name.startsWith('S') && !name.startsWith('Z') && !name.startsWith('A')) {
            name = `Galaxy ${name}`;
        } else if (name.startsWith('S') || name.startsWith('Z') || name.startsWith('A')) {
            name = `Galaxy ${name}`;
        }
        return normalizeModelStr(name);
    }

    // Google Pixel match
    m = title.match(/Google\s+Pixel\s+([A-Za-z0-9\s]+?)(?=\s+\d+[\/\s]|\s+\d+gb|\s*$)/i) ||
        title.match(/Pixel\s+([A-Za-z0-9\s]+?)(?=\s+\d+[\/\s]|\s+\d+gb|\s*$)/i);
    if (m) return normalizeModelStr(`Pixel ${m[1]}`);

    // Xiaomi match
    m = title.match(/Xiaomi\s+([A-Za-z0-9\s]+?)(?=\s+\d+[\/\s]|\s+\d+gb|\s*$)/i);
    if (m) return normalizeModelStr(`Xiaomi ${m[1]}`);

    // Apple Watch
    m = title.match(/Apple\s+Watch\s+([A-Za-z0-9\s]+?)(?=\s+\d+mm|\s+\d+мм|\s+LTE|\s*$)/i) ||
        title.match(/Watch\s+([A-Za-z0-9\s]+?)(?=\s+\d+mm|\s+\d+мм|\s+LTE|\s*$)/i);
    if (m) return normalizeModelStr(`Watch ${m[1]}`);

    // iPad
    m = title.match(/iPad\s*(Pro|Air|mini)?\s*(\d+[\.,]?\d*″|\d+)?/i);
    if (m) return normalizeModelStr(m[0]);

    // MacBook
    m = title.match(/MacBook\s*(Pro|Air)?\s*(\d+)?/i);
    if (m) return normalizeModelStr(m[0]);

    // AirPods
    m = title.match(/AirPods\s*(Pro\s*\d*|Max\s*\d*|\d+)/i);
    if (m) return normalizeModelStr(m[0]);

    // Dyson
    m = title.match(/Dyson\s+([A-Za-z0-9\s]+?)(?=\s+[A-Z][a-z]|\s*$)/i);
    if (m) return normalizeModelStr(`Dyson ${m[1]}`);

    // GoPro
    m = title.match(/GoPro\s+([A-Za-z0-9\s]+?)(?=\s+Edition|\s+Accessory|\s+Bundle|\s*$)/i);
    if (m) return normalizeModelStr(`GoPro ${m[1]}`);

    // DJI
    m = title.match(/DJI\s+([A-Za-z0-9\s]+?)(?=\s+Creator|\s+Combo|\s+Transmitter|\s*$)/i);
    if (m) return normalizeModelStr(`DJI ${m[1]}`);

    // Generic fallback: strip memory, storage, color, sim from title
    return normalizeModelStr(title
        .replace(/\s+\d+\/\d+/g, '')
        .replace(/\s+\d+\s*(gb|гб|tb|тб)/gi, '')
        .replace(/\s+(e?sim\+?e?sim|sim\+?sim|sim|esim)/gi, '')
        .replace(/\s+(black|white|desert|cosmic|orange|titanium|blue|deep|mist|gold|silver|grey|gray)/gi, ''));

}

const PAGE_SIZE = 12;

// a price hint that fits the narrow field: 1 120 790 → «1,1 млн», 89 990 stays
const shortPrice = (n) => {
    const v = Math.round(Number(n) || 0);
    if (!v) return '';
    return v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1).replace('.', ',')} млн` : v.toLocaleString('ru-RU');
};

// Category display order (until the owner sets one in the admin) matching v2.html setCatalog()
const catRank = (p) => CAT_ORDER[p?.category?.slug] ?? 9;

// «iPhone → Samsung → Pixel»: models of one brand go together (newest first) instead of interleaving in the order the API returns them.
// Things that are not a known phone family keep their place (0 = tie, the sort is stable).
const isPhoneModel = (m) => /iphone|galaxy|samsung|pixel/i.test(m || '');
const phoneModelCmp = (a, b, modelMap) => {
    const ma = extractProductModel(a, modelMap), mb = extractProductModel(b, modelMap);
    const pa = isPhoneModel(ma), pb = isPhoneModel(mb);
    if (!pa && !pb) return 0;
    if (pa !== pb) return pa ? -1 : 1;
    return compareModels(ma, mb);
};

export default function CatalogClient({
    initialProducts = [],
    categories = [],
    brands = [],
    officialModels = [],
    sections = [],
    searchParams = {}
}) {
    const router = useRouter();
    const pathname = usePathname();
    const currentSearchParams = useSearchParams();

    // Map of official models from DB
    // order set by hand in the admin («Витрина и порядок» → «Порядок товаров в каталоге»): { [categorySlug]: [productId, …] }
    const home = useSiteSetting('home', {});
    const adminRank = useCallback((p) => {
        const ids = home?.order?.[p?.category?.slug];
        const i = Array.isArray(ids) ? ids.indexOf(p?.id) : -1;
        return i < 0 ? 1e9 : i;
    }, [home]);

    const officialModelMap = useMemo(() => {
        const map = new Map();
        (officialModels || []).forEach(m => {
            if (m && m.id) map.set(m.id, m);
        });
        return map;
    }, [officialModels]);

    // 1. URL / Query state
    const urlCat = currentSearchParams.get('cat') || currentSearchParams.get('category') || searchParams.cat || searchParams.category || 'all';
    const urlBrand = currentSearchParams.get('brand') || searchParams.brand || '';
    const urlQ = currentSearchParams.get('q') || searchParams.q || '';
    const urlModel = currentSearchParams.get('model') || searchParams.model || null;
    const urlNew = (currentSearchParams.get('new') || searchParams.new) === '1';

    const [selectedCat, setSelectedCat] = useState(urlCat);
    const [selectedModelName, setSelectedModelName] = useState(urlModel || null);
    const [searchQuery, setSearchQuery] = useState(urlQ);
    // the tab is part of the address: /catalog/<section>/<tab>
    const urlSub = searchParams.sub || pathname.match(/^\/catalog\/[^/]+\/([^/?#]+)/)?.[1] || '';
    const [selectedSub, setSelectedSub] = useState(urlSub);
    const [selectedKind, setSelectedKind] = useState(''); // accessory kind (Clear Case…) inside a type
    const allKinds = useAccKinds();
    useEffect(() => { setSelectedSub(urlSub); }, [urlSub]);

    // the header search navigates to /catalog?q=… while this page is already open: follow the URL
    const firstUrlSync = useRef(true);
    useEffect(() => {
        if (firstUrlSync.current) { firstUrlSync.current = false; return; }
        setSearchQuery(urlQ);
        setSelectedCat(urlCat);
        setSelectedModelName(urlModel || null);
        setShownLimit(PAGE_SIZE);
    }, [urlQ, urlNew]); // eslint-disable-line react-hooks/exhaustive-deps

    // Filters
    const [selectedBrands, setSelectedBrands] = useState(urlBrand ? new Set([urlBrand]) : new Set());
    const [selectedMemories, setSelectedMemories] = useState(new Set());
    const [selectedColors, setSelectedColors] = useState(new Set());
    const [selectedSims, setSelectedSims] = useState(new Set());
    const [selectedDiags, setSelectedDiags] = useState(new Set());
    const [selectedRate, setSelectedRate] = useState(0);
    const [stockOnly, setStockOnly] = useState(false);
    const [hitsOnly, setHitsOnly] = useState(false);
    const [priceMinInput, setPriceMinInput] = useState('');
    const [priceMaxInput, setPriceMaxInput] = useState('');

    // Toolbar / Layout
    const [sort, setSort] = useState('pop'); // pop, new, asc, desc
    const [view, setView] = useState('grid'); // grid, list
    const [shownLimit, setShownLimit] = useState(PAGE_SIZE);
    const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

    // Accordions matching v2.html default states
    const [fgrpOpen, setFgrpOpen] = useState({
        price: true,
        brands: true,
        mem: true,
        col: false,
        sim: false,
        diag: false,
        rate: false,
        stock: true,
        type: true,
        kind: true,
        hit: true,
    });

    const toggleFgrp = (key) => {
        setFgrpOpen(prev => ({ ...prev, [key]: !prev[key] }));
    };

    // Keep url query state in sync
    useEffect(() => {
        if (urlCat && urlCat !== selectedCat) {
            setSelectedCat(urlCat);
            setSelectedModelName(null);
            setShownLimit(PAGE_SIZE);
        }
    }, [urlCat]);

    // Update URL when category changes
    const changeCategory = (catKey) => {
        setSelectedCat(catKey);
        setSelectedModelName(null);
        setShownLimit(PAGE_SIZE);


        const params = new URLSearchParams(window.location.search);
        if (catKey === 'all') {
            params.delete('cat');
            params.delete('category');
        } else {
            params.set('cat', catKey);
        }
        params.delete('model');
        params.delete('sub');
        setSelectedSub('');
        setSelectedKind('');
        const qs = params.toString();
        router.push(`/catalog${qs ? `?${qs}` : ''}`, { scroll: false });
    };

    // tabs inside the section («Все · Чехлы · …»): the address keeps the tab, so a tab can be shared and indexed
    const changeSub = (slug) => {
        setSelectedSub(slug);
        setSelectedKind('');
        setSelectedModelName(null); // a model of another tab («iPhone 17» under «Samsung») would leave the list empty
        setShownLimit(PAGE_SIZE);
        // only the address changes (no reload): the products are already here
        const params = new URLSearchParams(window.location.search);
        params.delete('cat'); params.delete('category'); params.delete('model');
        const qs = params.toString();
        window.history.replaceState(null, '', `/catalog/${selectedCat}${slug ? `/${slug}` : ''}${qs ? `?${qs}` : ''}`);
    };

    // Category chips: «Все» and «iPhone» are built in; the sections come from the admin (names, order, hidden ones left out)
    const categoryButtons = useMemo(() => {
        const head = [
            { key: 'all', label: 'Все' },
            { key: 'iphone', label: 'iPhone' },
        ];
        const fromAdmin = visibleCategories(categories).filter(c => c.slug).map(c => ({ key: c.slug, label: c.name }));
        // «Б/У» is a filter by the used flag; it stays as a chip unless the admin has a section with that address (then the section rules)
        const hasBu = categories.some(c => c.slug === 'bu');
        const tail = hasBu ? [] : [{ key: 'bu', label: 'Б/У техника' }];
        if (!fromAdmin.length) {
            // the API did not answer: keep the built-in set
            return [...head,
                { key: 'smartfony', label: 'Смартфоны' }, { key: 'planshety', label: 'Планшеты' }, { key: 'noutbuki', label: 'Ноутбуки' },
                { key: 'naushniki', label: 'Наушники' }, { key: 'smart-chasy', label: 'Смарт-часы' }, { key: 'aksessuary', label: 'Аксессуары' }, ...tail];
        }
        return [...head, ...fromAdmin, ...tail];
    }, [categories]);

    // tabs of the open section
    const section = useMemo(() => sectionBySlug(sections, selectedCat), [sections, selectedCat]);
    const subTabs = useMemo(() => section?.subgroups || [], [section]);
    const activeSub = subTabs.find(s => s.slug === selectedSub) || null;

    // kinds of the open accessory tab («Чехлы» → Clear Case…): only those that have products
    const kindTiles = useMemo(() => {
        if (selectedCat !== 'aksessuary' || !activeSub) return [];
        const type = Object.keys(ASUB).find(k => ASUB[k].toLowerCase() === String(activeSub.name || '').trim().toLowerCase());
        if (!type) return [];
        const inTab = initialProducts.filter(p => p._kind && inSubgroup(p, activeSub, subTabs));
        return allKinds.filter(k => k.sub === type && inTab.some(p => p._kind === k.id)).map(k => ({ ...k, count: inTab.filter(p => p._kind === k.id).length }));
    }, [selectedCat, activeSub, subTabs, initialProducts, allKinds]);

    // Active Category Title
    const activeCategoryTitle = useMemo(() => {
        if (searchQuery.trim()) return `Поиск: «${searchQuery.trim()}»`;
        if (urlNew) return 'Новинки';
        if (selectedCat === 'iphone') return 'iPhone';
        if (selectedCat === 'bu') return 'Б/У техника';
        if (selectedCat === 'all') return 'Каталог';
        const found = categoryButtons.find(c => c.key === selectedCat);
        return found ? found.label : 'Каталог';
    }, [searchQuery, selectedCat, categoryButtons, urlNew]);

    // 2. Base category products
    const baseCategoryProducts = useMemo(() => {
        return initialProducts.filter(p => {
            // «Новинка» flag set in the admin (?new=1)
            if (urlNew && !p.isNew) return false;

            // Category filter
            if (selectedCat === 'iphone') {
                const isPhone = p.categoryId === 1 || p.category?.slug === 'smartfony';
                const isApple = p.brandId === 1 || (p.brand?.name || '').toLowerCase() === 'apple' || (p.title || '').toLowerCase().includes('iphone');
                if (!isPhone || !isApple) return false;
            } else if (selectedCat === 'bu') {
                const isBu = p.isBt || (p.title || '').toLowerCase().includes('б/у') || (p.title || '').toLowerCase().includes('бу ');
                if (!isBu) return false;
            } else if (selectedCat !== 'all') {
                if (p.category?.slug !== selectedCat && p.categoryId !== selectedCat) return false;
            }

            // new goods only: used ones (Б/У) are shown under «Б/У техника» and in search results, not mixed into «Все», «iPhone», sections and models
            if (selectedCat !== 'bu' && !searchQuery.trim()) {
                const used = p.isBt || /б\/у|бу\s/i.test(p.title || '');
                if (used) return false;
            }

            // tab inside the section
            if (activeSub && !inSubgroup(p, activeSub, subTabs)) return false;
            if (selectedKind && p._kind !== selectedKind) return false;

            // Search query filter
            if (searchQuery.trim()) {
                // Russian or Latin: "айфон 18 про" finds "iPhone 18 Pro"
                const hay = [p.title, typeof p.brand === 'object' ? p.brand?.name : p.brand, p.category?.name].filter(Boolean).join(' ');
                const titleMatch = matchesQuery(hay, searchQuery);
                const brandMatch = false, catMatch = false;
                if (!titleMatch && !brandMatch && !catMatch) return false;
            }

            return true;
        });
    }, [initialProducts, selectedCat, searchQuery, urlNew, activeSub, subTabs, selectedKind]);

    // Precompute the best studio image for each model across all initial products
    const modelBestImageMap = useMemo(() => {
        const map = new Map();

        const isBuProduct = (p) => {
            return !!p.isBt || /б\/у|бу\s/i.test(p.title || '');
        };

        const getProductImage = (p) => {
            for (const v of (p.variants || [])) {
                if (v.images?.length) return v.images[0];
            }
            if (p.images?.length) return p.images[0];
            return null;
        };

        initialProducts.forEach(p => {
            const modelName = extractProductModel(p, officialModelMap);
            if (!modelName) return;

            const img = getProductImage(p);
            if (!img) return;

            const isBu = isBuProduct(p);
            const titleClean = (p.title || '').trim().toLowerCase();
            const modelClean = modelName.toLowerCase();

            // Quality score:
            // Non-BU products get top priority (+1000)
            // Title matching the model name directly gets priority (+500)
            // Clean transparent png / webp gets priority (+50)
            let score = 0;
            if (!isBu) score += 1000;
            if (titleClean === modelClean || titleClean === `apple ${modelClean}` || titleClean === `samsung ${modelClean}`) {
                score += 500;
            } else if (titleClean.startsWith(modelClean) || titleClean.startsWith(`apple ${modelClean}`)) {
                score += 200;
            }
            if (/\.(png|webp)$/i.test(img.path || '')) score += 50;

            const current = map.get(modelName);
            if (!current || score > current.score) {
                map.set(modelName, { img, score });
            }
        });

        return map;
    }, [initialProducts, officialModelMap]);

    // 3. Unique Models for Model Slider (Grouped by distinct Model Name, NOT individual products!)
    const modelSliderItems = useMemo(() => {
        const modelMap = new Map();

        baseCategoryProducts.forEach(p => {
            const modelName = extractProductModel(p, officialModelMap);
            if (!modelName) return;

            if (!modelMap.has(modelName)) {
                // Find cleanest representative studio image
                let img = modelBestImageMap.get(modelName)?.img || null;
                if (!img) {
                    for (const v of (p.variants || [])) {
                        if (v.images?.length) {
                            img = v.images[0];
                            break;
                        }
                    }
                    if (!img && p.images?.length) img = p.images[0];
                }

                modelMap.set(modelName, {
                    name: modelName,
                    image: img,
                    rank: catRank(p),
                    adminRank: adminRank(p),
                    productIds: [p.id]
                });
            } else {
                const existing = modelMap.get(modelName);
                existing.productIds.push(p.id);
                existing.adminRank = Math.min(existing.adminRank, adminRank(p));
            }
        });

        const list = Array.from(modelMap.values());

        // Sort models: category order, then iPhone (newest first), then Samsung, then the rest
        list.sort((a, b) => {
            if (a.rank !== b.rank) return a.rank - b.rank;
            if (a.adminRank !== b.adminRank) return a.adminRank - b.adminRank;
            return compareModels(a.name, b.name); // iPhone by model first, then Samsung
        });

        return list;
    }, [baseCategoryProducts, officialModelMap, modelBestImageMap, adminRank]);

    // 4. Products matching selected model filter
    const modelFilteredProducts = useMemo(() => {
        if (!selectedModelName) return baseCategoryProducts;
        return baseCategoryProducts.filter(p => {
            const m = extractProductModel(p, officialModelMap);
            return m === selectedModelName;
        });
    }, [baseCategoryProducts, selectedModelName, officialModelMap]);

    // 5. Flatten all matching products into single-variant items
    const allVariants = useMemo(() => {
        return flattenProductsAll(modelFilteredProducts);
    }, [modelFilteredProducts]);

    // Helper to get variant price
    const getVariantPrice = useCallback((v) => {
        const variant = v.variants?.[0];
        if (!variant) return 0;
        if (variant.simTypes?.length) {
            const prices = variant.simTypes.map(s => Number(s.price)).filter(n => n > 0);
            if (prices.length) return Math.min(...prices);
        }
        return Number(variant.price) || 0;
    }, []);

    // 6. Compute dynamic filter options from allVariants
    const filterOptions = useMemo(() => {
        const brandCountMap = new Map();
        const memSet = new Set();
        const colorMap = new Map();
        const simSet = new Set();
        const diagSet = new Set();
        let hasRated = false;
        let minP = Infinity;
        let maxP = 0;

        allVariants.forEach(item => {
            const v = item.variants?.[0];
            const price = getVariantPrice(item);
            if (price > 0) {
                if (price < minP) minP = price;
                if (price > maxP) maxP = price;
            }

            if (Number(item.rating) > 0) hasRated = true;

            // Brand
            const b = (typeof item.brand === 'object' ? item.brand?.name : item.brand) || 
                      (item.title?.toLowerCase().includes('iphone') ? 'Apple' : 
                       item.title?.toLowerCase().includes('galaxy') ? 'Samsung' : 'Другие');
            if (b) {
                brandCountMap.set(b, (brandCountMap.get(b) || 0) + 1);
            }

            // Memory
            if (v?.memory?.name && v.memory.name.trim()) {
                memSet.add(formatMemory(v.memory.name));
            }

            // Color
            if (v?.color?.name && v.color.name.trim()) {
                const cname = colorGroup(v.color.name).label; // «White» and «Белый» are one entry; unclear names stay as they are
                if (!colorMap.has(cname)) {
                    colorMap.set(cname, { name: cname, hex: v.color.hex || '#CCCCCC' });
                }
            }

            // SIM
            const simName = v?.simTypes?.[0]?.simType?.name || v?.simTypes?.[0]?.name;
            if (simName && simName.trim()) {
                simSet.add(simName.trim());
            }

            // Diagonal
            const diag = item.diagonal || v?.diagonal;
            if (diag && String(diag).trim()) {
                const cleanD = String(diag).trim().replace(',', '.');
                const num = parseFloat(cleanD);
                if (num > 0 && num < 100) {
                    diagSet.add(formatDiagonal(String(num)));
                }
            }
        });

        // Sort memories by real size (256 ГБ < 512 ГБ < 1 ТБ < 2 ТБ)
        const sortedMems = Array.from(memSet).sort((a, b) => memoryGb(a) - memoryGb(b));

        // Sort diagonals numerically
        const sortedDiags = Array.from(diagSet).sort((a, b) => parseFloat(a.replace(',', '.')) - parseFloat(b.replace(',', '.')));

        const brandsList = Array.from(brandCountMap.entries()).map(([name, count]) => ({ name, count }));
        brandsList.sort((a, b) => b.count - a.count);

        return {
            minPrice: minP === Infinity ? 0 : minP,
            maxPrice: maxP,
            brands: brandsList,
            memories: sortedMems,
            colors: Array.from(colorMap.values()),
            sims: Array.from(simSet),
            diagonals: sortedDiags,
            hasRating: hasRated,
        };
    }, [allVariants, getVariantPrice]);

    // 7. Apply filters to variants
    const filteredVariants = useMemo(() => {
        const minFilter = priceMinInput !== '' ? Number(priceMinInput) : 0;
        const maxFilter = priceMaxInput !== '' ? Number(priceMaxInput) : Infinity;

        return allVariants.filter(item => {
            const v = item.variants?.[0];
            const price = getVariantPrice(item);

            // Price
            if (minFilter > 0 && price < minFilter) return false;
            if (maxFilter < Infinity && price > maxFilter) return false;

            // Brand
            if (selectedBrands.size > 0) {
                const b = (typeof item.brand === 'object' ? item.brand?.name : item.brand) || 
                          (item.title?.toLowerCase().includes('iphone') ? 'Apple' : 
                           item.title?.toLowerCase().includes('galaxy') ? 'Samsung' : '');
                if (!selectedBrands.has(b)) return false;
            }

            // Memory
            if (selectedMemories.size > 0) {
                const mem = v?.memory?.name ? formatMemory(v.memory.name) : '';
                if (!selectedMemories.has(mem)) return false;
            }

            // Color
            if (selectedColors.size > 0) {
                const cname = v?.color?.name ? colorGroup(v.color.name).label : '';
                if (!selectedColors.has(cname)) return false;
            }

            // SIM
            if (selectedSims.size > 0) {
                const sim = (v?.simTypes?.[0]?.simType?.name || v?.simTypes?.[0]?.name || '').trim();
                if (!selectedSims.has(sim)) return false;
            }

            // Diagonal
            if (selectedDiags.size > 0) {
                const diag = item.diagonal || v?.diagonal;
                if (!diag) return false;
                const cleanD = String(diag).trim().replace(',', '.');
                const num = parseFloat(cleanD);
                if (!selectedDiags.has(formatDiagonal(String(num)))) return false;
            }

            // Rating
            if (selectedRate > 0 && (Number(item.rating) || 0) < selectedRate) {
                return false;
            }

            if (hitsOnly && !item.isHit) return false;

            // Stock
            if (stockOnly) {
                if (v?.isAvailable === false || price <= 0) return false;
            }

            return true;
        });
    }, [allVariants, getVariantPrice, priceMinInput, priceMaxInput, selectedBrands, selectedMemories, selectedColors, selectedSims, selectedDiags, selectedRate, stockOnly, hitsOnly, selectedKind]);

    // variants of one phone model: the smallest memory first, the cheapest inside it (256 ГБ before 512 ГБ / 1 ТБ / 2 ТБ) instead of the order the API returns them;
    // other things (accessories, different models) keep their order — 0 = tie
    const sameModelByPrice = useCallback((a, b) => {
        const ma = extractProductModel(a, officialModelMap), mb = extractProductModel(b, officialModelMap);
        if (!isPhoneModel(ma) || ma !== mb) return 0;
        const gb = (x) => memoryGb(formatMemory(x?.variants?.[0]?.memory?.name || '')) || Infinity;
        return gb(a) - gb(b) || (getVariantPrice(a) || Infinity) - (getVariantPrice(b) || Infinity) || 0; // 256 ГБ first, then by price; no memory / no price = last
    }, [officialModelMap, getVariantPrice]);

    // 8. Sort filtered variants
    const sortedVariants = useMemo(() => {
        const list = [...filteredVariants];

        if (sort === 'asc') {
            list.sort((a, b) => getVariantPrice(a) - getVariantPrice(b));
        } else if (sort === 'desc') {
            list.sort((a, b) => getVariantPrice(b) - getVariantPrice(a));
        } else if (sort === 'new') {
            list.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || phoneModelCmp(a, b, officialModelMap) || sameModelByPrice(a, b));
        } else if (sort === 'rate') {
            list.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
        } else {
            // Default / Popular: available first, then category order (as in v2.html), then the brand's models together
            // (iPhone newest first → Samsung → Pixel), then hits
            list.sort((a, b) => {
                const aAvail = (a.variants?.[0]?.isAvailable !== false && getVariantPrice(a) > 0) ? 1 : 0;
                const bAvail = (b.variants?.[0]?.isAvailable !== false && getVariantPrice(b) > 0) ? 1 : 0;
                if (bAvail !== aAvail) return bAvail - aAvail;
                if (catRank(a) !== catRank(b)) return catRank(a) - catRank(b);
                const ra = adminRank(a), rb = adminRank(b); // the admin's manual order wins over the automatic one
                if (ra !== rb) return ra - rb;
                const byModel = phoneModelCmp(a, b, officialModelMap);
                if (byModel) return byModel;
                if (b.isHit !== a.isHit) return (b.isHit ? 1 : 0) - (a.isHit ? 1 : 0);
                return sameModelByPrice(a, b);
            });
        }

        return list;
    }, [filteredVariants, sort, getVariantPrice, officialModelMap, adminRank, sameModelByPrice]);

    // 8b. The general smartphone catalog shows one variable card per model (it opens to its variants on the product page);
    // once a model is picked in the model row, its variants are separate cards again
    const grouped = !selectedModelName && selectedCat === 'smartfony';
    const displayItems = useMemo(() => (grouped ? groupByProduct(sortedVariants) : sortedVariants), [grouped, sortedVariants]);

    // 9. Pagination slice
    const shownVariants = useMemo(() => {
        return displayItems.slice(0, shownLimit);
    }, [displayItems, shownLimit]);

    // Count of active filters
    const activeFiltersCount = useMemo(() => {
        let count = 0;
        if (priceMinInput !== '') count++;
        if (priceMaxInput !== '') count++;
        count += selectedBrands.size;
        count += selectedMemories.size;
        count += selectedColors.size;
        count += selectedSims.size;
        count += selectedDiags.size;
        if (selectedRate > 0) count++;
        if (stockOnly) count++;
        if (hitsOnly) count++;
        if (selectedKind) count++;
        return count;
    }, [priceMinInput, priceMaxInput, selectedBrands, selectedMemories, selectedColors, selectedSims, selectedDiags, selectedRate, stockOnly, hitsOnly, selectedKind]);

    // Reset filters
    const resetFilters = () => {
        setPriceMinInput('');
        setPriceMaxInput('');
        setSelectedBrands(new Set());
        setSelectedMemories(new Set());
        setSelectedColors(new Set());
        setSelectedSims(new Set());
        setSelectedDiags(new Set());
        setSelectedRate(0);
        setStockOnly(false);
        setHitsOnly(false);
        setSelectedKind('');
        setShownLimit(PAGE_SIZE);
    };

    // Toggle set helper
    const toggleInSet = (set, setFn, item) => {
        const next = new Set(set);
        if (next.has(item)) next.delete(item);
        else next.add(item);
        setFn(next);
        setShownLimit(PAGE_SIZE);
    };

    // Price preset button handler
    const applyPricePreset = (min, max) => {
        const isCurrentlyActive =
            (min ? priceMinInput === String(min) : (priceMinInput === '' || priceMinInput === '0')) &&
            (max ? priceMaxInput === String(max) : (priceMaxInput === '' || priceMaxInput === '0')) &&
            (priceMinInput !== '' || priceMaxInput !== '');

        if (isCurrentlyActive) {
            setPriceMinInput('');
            setPriceMaxInput('');
        } else {
            setPriceMinInput(min ? String(min) : '');
            setPriceMaxInput(max ? String(max) : '');
        }
        setShownLimit(PAGE_SIZE);
    };

    // Mouse drag-to-scroll for models carousel
    const modelsScrollRef = React.useRef(null);
    const [isMouseDown, setIsMouseDown] = React.useState(false);
    const [startX, setStartX] = React.useState(0);
    const [scrollLeftState, setScrollLeftState] = React.useState(0);
    const hasDraggedRef = React.useRef(false);

    const handleModelsMouseDown = (e) => {
        if (!modelsScrollRef.current) return;
        setIsMouseDown(true);
        hasDraggedRef.current = false;
        setStartX(e.pageX - modelsScrollRef.current.offsetLeft);
        setScrollLeftState(modelsScrollRef.current.scrollLeft);
    };

    const handleModelsMouseLeaveOrUp = () => {
        setIsMouseDown(false);
    };

    const handleModelsMouseMove = (e) => {
        if (!isMouseDown || !modelsScrollRef.current) return;
        const x = e.pageX - modelsScrollRef.current.offsetLeft;
        const walk = (x - startX) * 1.5;
        if (Math.abs(walk) > 4) {
            hasDraggedRef.current = true;
        }
        modelsScrollRef.current.scrollLeft = scrollLeftState - walk;
    };

    return (
        <div className="catalog-page-wrapper">
            {/* Header Section matching v2.html */}
            <section className="page-head">
                <div className="wrap">
                    <div className="crumbs">
                        <Link href="/">Главная</Link>
                        <span>/</span>
                        <Link href="/catalog">Каталог</Link>
                        {selectedCat !== 'all' && (
                            <>
                                <span>/</span>
                                {activeSub ? <Link href={`/catalog/${selectedCat}`}>{activeCategoryTitle}</Link> : <span>{activeCategoryTitle}</span>}
                            </>
                        )}
                        {activeSub && (
                            <>
                                <span>/</span>
                                <span>{activeSub.name}</span>
                            </>
                        )}
                        {selectedModelName && (
                            <>
                                <span>/</span>
                                <span>{selectedModelName}</span>
                            </>
                        )}
                    </div>
                    <h1>{selectedModelName || activeCategoryTitle}</h1>
                    <span style={{ color: 'var(--ink-muted)' }}>
                        {sortedVariants.length} {plural(sortedVariants.length, ['товар', 'товара', 'товаров'])}
                    </span>
                </div>
            </section>

            {/* Page Body */}
            <div className="wrap page-body">
                {/* Category Chips horizontal row */}
                <div className="chips" role="group" aria-label="Категории">
                    {categoryButtons.map(c => {
                        const isPressed = selectedCat === c.key;
                        return (
                            <button
                                key={c.key}
                                className="chip"
                                aria-pressed={isPressed}
                                onClick={() => changeCategory(c.key)}
                                type="button"
                            >
                                {c.label}
                            </button>
                        );
                    })}
                </div>

                {selectedCat === 'bu' && (
                    <aside className="used-availability" aria-label="Уточнение наличия">
                        <span className="used-availability-icon" aria-hidden="true"><MessageCircle size={22} strokeWidth={1.8} /></span>
                        <div className="used-availability-copy">
                            <h2>Уточните наличие перед заказом и оплатой</h2>
                            <p>Напишите или позвоните нам — проверим устройство перед покупкой и забронируем его для вас.</p>
                        </div>
                        <div className="used-availability-actions">
                            <a className="btn used-availability-action" href={TELEGRAM_CONTACT_URL} target="_blank" rel="noopener">
                                <Send size={16} aria-hidden="true" /> Telegram
                            </a>
                            <a className="btn used-availability-action used-availability-call" href="tel:+79675368903">
                                <Phone size={16} aria-hidden="true" /> Позвонить
                            </a>
                        </div>
                    </aside>
                )}

                {/* Tabs of the section (subgroups from the admin) */}
                {subTabs.length > 0 && (
                    <div className="chips sub-tabs" role="group" aria-label={`${activeCategoryTitle}: подгруппы`}>
                        <button className="chip" type="button" aria-pressed={!activeSub} onClick={() => changeSub('')}>{section.allLabel || 'Все'}</button>
                        {subTabs.map(t => (
                            <button key={t.id} className="chip" type="button" aria-pressed={activeSub?.id === t.id} onClick={() => changeSub(t.slug)}>{t.name}</button>
                        ))}
                    </div>
                )}

                {kindTiles.length > 0 && (
                    <div className="kind-tiles" role="group" aria-label="Вид">
                        <button type="button" className="kind-t" aria-pressed={!selectedKind} onClick={() => { setSelectedKind(''); setShownLimit(PAGE_SIZE); }}>Все виды</button>
                        {kindTiles.map(k => (
                            <button key={k.id} type="button" className="kind-t" aria-pressed={selectedKind === k.id} onClick={() => { setSelectedKind(k.id); setShownLimit(PAGE_SIZE); }}>
                                {k.name}<small>{k.count}</small>
                            </button>
                        ))}
                    </div>
                )}

                {/* Models Carousel horizontal slider (Clean distinct MODELS with Apple drag & scroll) */}
                {modelSliderItems.length > 1 && (
                    <div
                        className="models"
                        role="group"
                        aria-label="Модели"
                        ref={modelsScrollRef}
                        onMouseDown={handleModelsMouseDown}
                        onMouseLeave={handleModelsMouseLeaveOrUp}
                        onMouseUp={handleModelsMouseLeaveOrUp}
                        onMouseMove={handleModelsMouseMove}
                        style={{ cursor: isMouseDown ? 'grabbing' : 'default' }}
                    >
                        <button
                            className={`model ${!selectedModelName ? 'on' : ''}`}
                            aria-pressed={!selectedModelName}
                            onClick={() => {
                                if (hasDraggedRef.current) return;
                                setSelectedModelName(null);
                                setShownLimit(PAGE_SIZE);
                            }}
                            type="button"
                        >
                            <span className="mart all"><b>Все</b></span>
                            <span>Все модели</span>
                        </button>
                        {modelSliderItems.map(m => {
                            const isPressed = selectedModelName === m.name;
                            return (
                                <button
                                    key={m.name}
                                    className={`model ${isPressed ? 'on' : ''}`}
                                    aria-pressed={isPressed}
                                    onClick={() => {
                                        if (hasDraggedRef.current) return;
                                        setSelectedModelName(prev => prev === m.name ? null : m.name);
                                        setShownLimit(PAGE_SIZE);
                                    }}
                                    type="button"
                                    title={m.name}
                                >
                                    <span className="mart">
                                        {m.image ? (
                                            <span style={{ position: 'relative', width: '64px', height: '64px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <CustomImage
                                                    image={m.image.path?.startsWith('http') ? m.image.path : `${NEXT_PUBLIC_URL}/${(m.image.path || '').replace(/^\//, '')}`}
                                                    title={m.name}
                                                    fill
                                                    className="!object-contain !object-center pointer-events-none"
                                                    style={{ mixBlendMode: 'multiply' }}
                                                    sizes="64px"
                                                />
                                            </span>
                                        ) : (
                                            <span style={{ fontSize: '11px', color: 'var(--muted)' }}>Фото</span>
                                        )}
                                    </span>
                                    <span>{cleanTitle(m.name)}</span>
                                </button>
                            );
                        })}
                    </div>
                )}


                {/* Main 2-column Layout */}
                <div className="cat-layout">
                    {/* Left Sidebar Filters */}
                    <aside
                        className="filters"
                        id="filters"
                        data-open={isMobileFilterOpen ? "1" : undefined}
                        aria-label="Фильтры"
                    >
                        {/* Filter Header */}
                        <div className="f-head">
                            <b>Фильтры</b>
                            {activeFiltersCount > 0 && (
                                <button
                                    className="link-u"
                                    onClick={resetFilters}
                                    style={{ fontSize: '14px' }}
                                    type="button"
                                >
                                    Сбросить ({activeFiltersCount})
                                </button>
                            )}
                            <button
                                className="icon-btn f-close"
                                onClick={() => setIsMobileFilterOpen(false)}
                                aria-label="Закрыть фильтры"
                                style={{ color: 'var(--ink)', borderColor: 'var(--line)' }}
                                type="button"
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                                    <path d="M6 6l12 12M18 6L6 18" />
                                </svg>
                            </button>
                        </div>

                        {/* Accordion: Price */}
                        <section className={`fgrp ${fgrpOpen.price ? 'open' : ''}`}>
                            <button
                                type="button"
                                className="fgrp-h"
                                onClick={() => toggleFgrp('price')}
                                aria-expanded={fgrpOpen.price}
                                aria-controls="fg-price"
                            >
                                <span>
                                    Цена, ₽
                                    {(priceMinInput !== '' || priceMaxInput !== '') && (
                                        <i className="fcount">{(priceMinInput !== '' ? 1 : 0) + (priceMaxInput !== '' ? 1 : 0)}</i>
                                    )}
                                </span>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M6 9l6 6 6-6" />
                                </svg>
                            </button>
                            <div className="fgrp-b" id="fg-price" hidden={!fgrpOpen.price}>
                                <div className="price-in">
                                    <label htmlFor="fmin">
                                        от
                                        <input
                                            id="fmin"
                                            inputMode="numeric"
                                            data-f="min"
                                            placeholder={shortPrice(filterOptions.minPrice) || '0'}
                                            value={priceMinInput}
                                            onChange={(e) => {
                                                setPriceMinInput(e.target.value.replace(/\D/g, ''));
                                                setShownLimit(PAGE_SIZE);
                                            }}
                                        />
                                    </label>
                                    <label htmlFor="fmax">
                                        до
                                        <input
                                            id="fmax"
                                            inputMode="numeric"
                                            data-f="max"
                                            placeholder={shortPrice(filterOptions.maxPrice) || '200 000'}
                                            value={priceMaxInput}
                                            onChange={(e) => {
                                                setPriceMaxInput(e.target.value.replace(/\D/g, ''));
                                                setShownLimit(PAGE_SIZE);
                                            }}
                                        />
                                    </label>
                                </div>
                                <div className="presets">
                                    {[
                                        { min: 0, max: 30000, label: 'до 30 000' },
                                        { min: 30000, max: 70000, label: '30–70 тыс.' },
                                        { min: 70000, max: 0, label: 'от 70 000' }
                                    ].map((r, i) => {
                                        const on =
                                            (r.min ? priceMinInput === String(r.min) : (priceMinInput === '' || priceMinInput === '0')) &&
                                            (r.max ? priceMaxInput === String(r.max) : (priceMaxInput === '' || priceMaxInput === '0')) &&
                                            (priceMinInput !== '' || priceMaxInput !== '');
                                        return (
                                            <button
                                                key={i}
                                                type="button"
                                                className="mmb"
                                                aria-pressed={on}
                                                onClick={() => applyPricePreset(r.min, r.max)}
                                            >
                                                {r.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        {/* Accessories: type, kind and hits (price, brand and stock are below) */}
                        {selectedCat === 'aksessuary' && subTabs.length > 0 && (
                        <section className={`fgrp ${fgrpOpen.type ? 'open' : ''}`}>
                            <button type="button" className="fgrp-h" onClick={() => toggleFgrp('type')} aria-expanded={fgrpOpen.type} aria-controls="fg-type">
                                <span>Тип</span>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                            </button>
                            <div className="fgrp-b" id="fg-type" hidden={!fgrpOpen.type}>
                                <div className="chk-grid">
                                    <label className="chk"><input type="radio" name="f-type" checked={!activeSub} onChange={() => changeSub('')} /><span>{section.allLabel || 'Все'}</span></label>
                                    {subTabs.map(t => <label key={t.id} className="chk"><input type="radio" name="f-type" checked={activeSub?.id === t.id} onChange={() => changeSub(t.slug)} /><span>{t.name}</span></label>)}
                                </div>
                            </div>
                        </section>
                        )}
                        {kindTiles.length > 0 && (
                        <section className={`fgrp ${fgrpOpen.kind ? 'open' : ''}`}>
                            <button type="button" className="fgrp-h" onClick={() => toggleFgrp('kind')} aria-expanded={fgrpOpen.kind} aria-controls="fg-kind">
                                <span>Вид{selectedKind && <i className="fcount">1</i>}</span>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                            </button>
                            <div className="fgrp-b" id="fg-kind" hidden={!fgrpOpen.kind}>
                                <div className="chk-grid">
                                    <label className="chk"><input type="radio" name="f-kind" checked={!selectedKind} onChange={() => { setSelectedKind(''); setShownLimit(PAGE_SIZE); }} /><span>Все</span></label>
                                    {kindTiles.map(k => <label key={k.id} className="chk"><input type="radio" name="f-kind" checked={selectedKind === k.id} onChange={() => { setSelectedKind(k.id); setShownLimit(PAGE_SIZE); }} /><span>{k.name}</span></label>)}
                                </div>
                            </div>
                        </section>
                        )}
                        {selectedCat === 'aksessuary' && (
                        <section className={`fgrp ${fgrpOpen.hit ? 'open' : ''}`}>
                            <button type="button" className="fgrp-h" onClick={() => toggleFgrp('hit')} aria-expanded={fgrpOpen.hit} aria-controls="fg-hit">
                                <span>Хиты{hitsOnly && <i className="fcount">1</i>}</span>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
                            </button>
                            <div className="fgrp-b" id="fg-hit" hidden={!fgrpOpen.hit}>
                                <label className="chk"><input type="checkbox" checked={hitsOnly} onChange={(e) => { setHitsOnly(e.target.checked); setShownLimit(PAGE_SIZE); }} /><span>Только хиты</span></label>
                            </div>
                        </section>
                        )}

                        {/* Accordion: Brands */}
                        {filterOptions.brands.length > 1 && (
                            <section className={`fgrp ${fgrpOpen.brands ? 'open' : ''}`}>
                                <button
                                    type="button"
                                    className="fgrp-h"
                                    onClick={() => toggleFgrp('brands')}
                                    aria-expanded={fgrpOpen.brands}
                                    aria-controls="fg-brands"
                                >
                                    <span>
                                        Бренд
                                        {selectedBrands.size > 0 && <i className="fcount">{selectedBrands.size}</i>}
                                    </span>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>
                                <div className="fgrp-b" id="fg-brands" hidden={!fgrpOpen.brands}>
                                    <div className="chk-grid">
                                        {filterOptions.brands.map(b => {
                                            const id = `f-brands-${b.name.replace(/[^a-zA-Zа-яА-Я0-9]/g, '')}`;
                                            return (
                                                <label key={b.name} className="chk" htmlFor={id}>
                                                    <input
                                                        type="checkbox"
                                                        id={id}
                                                        data-f="brands"
                                                        value={b.name}
                                                        checked={selectedBrands.has(b.name)}
                                                        onChange={() => toggleInSet(selectedBrands, setSelectedBrands, b.name)}
                                                    />
                                                    <span>{b.name}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Accordion: Memories */}
                        {filterOptions.memories.length > 0 && (
                            <section className={`fgrp ${fgrpOpen.mem ? 'open' : ''}`}>
                                <button
                                    type="button"
                                    className="fgrp-h"
                                    onClick={() => toggleFgrp('mem')}
                                    aria-expanded={fgrpOpen.mem}
                                    aria-controls="fg-mem"
                                >
                                    <span>
                                        Встроенная память
                                        {selectedMemories.size > 0 && <i className="fcount">{selectedMemories.size}</i>}
                                    </span>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>
                                <div className="fgrp-b" id="fg-mem" hidden={!fgrpOpen.mem}>
                                    <div className="chk-grid">
                                        {filterOptions.memories.map(m => {
                                            const id = `f-mem-${m.replace(/[^a-zA-Zа-яА-Я0-9]/g, '')}`;
                                            return (
                                                <label key={m} className="chk" htmlFor={id}>
                                                    <input
                                                        type="checkbox"
                                                        id={id}
                                                        data-f="mem"
                                                        value={m}
                                                        checked={selectedMemories.has(m)}
                                                        onChange={() => toggleInSet(selectedMemories, setSelectedMemories, m)}
                                                    />
                                                    <span>{m}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Accordion: Colors */}
                        {filterOptions.colors.length > 0 && (
                            <section className={`fgrp ${fgrpOpen.col ? 'open' : ''}`}>
                                <button
                                    type="button"
                                    className="fgrp-h"
                                    onClick={() => toggleFgrp('col')}
                                    aria-expanded={fgrpOpen.col}
                                    aria-controls="fg-col"
                                >
                                    <span>
                                        Цвет
                                        {selectedColors.size > 0 && <i className="fcount">{selectedColors.size}</i>}
                                    </span>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>
                                <div className="fgrp-b" id="fg-col" hidden={!fgrpOpen.col}>
                                    <div className="col-list">
                                        {filterOptions.colors.map(c => {
                                            const id = `f-col-${c.name.replace(/[^a-zA-Zа-яА-Я0-9]/g, '')}`;
                                            return (
                                                <label key={c.name} className="chk" htmlFor={id} title={c.name}>
                                                    <input
                                                        type="checkbox"
                                                        id={id}
                                                        data-f="col"
                                                        value={c.name}
                                                        checked={selectedColors.has(c.name)}
                                                        onChange={() => toggleInSet(selectedColors, setSelectedColors, c.name)}
                                                    />
                                                    <i className="dot" style={{ background: c.hex }}></i>
                                                    <span>{c.name}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Accordion: SIM Type */}
                        {filterOptions.sims.length > 0 && (
                            <section className={`fgrp ${fgrpOpen.sim ? 'open' : ''}`}>
                                <button
                                    type="button"
                                    className="fgrp-h"
                                    onClick={() => toggleFgrp('sim')}
                                    aria-expanded={fgrpOpen.sim}
                                    aria-controls="fg-sim"
                                >
                                    <span>
                                        SIM-карта
                                        {selectedSims.size > 0 && <i className="fcount">{selectedSims.size}</i>}
                                    </span>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>
                                <div className="fgrp-b" id="fg-sim" hidden={!fgrpOpen.sim}>
                                    <div className="chk-grid">
                                        {filterOptions.sims.map(s => {
                                            const id = `f-sim-${s.replace(/[^a-zA-Zа-яА-Я0-9]/g, '')}`;
                                            return (
                                                <label key={s} className="chk" htmlFor={id}>
                                                    <input
                                                        type="checkbox"
                                                        id={id}
                                                        data-f="sim"
                                                        value={s}
                                                        checked={selectedSims.has(s)}
                                                        onChange={() => toggleInSet(selectedSims, setSelectedSims, s)}
                                                    />
                                                    <span>{s}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Accordion: Screen Diagonal */}
                        {filterOptions.diagonals?.length > 1 && (
                            <section className={`fgrp ${fgrpOpen.diag ? 'open' : ''}`}>
                                <button
                                    type="button"
                                    className="fgrp-h"
                                    onClick={() => toggleFgrp('diag')}
                                    aria-expanded={fgrpOpen.diag}
                                    aria-controls="fg-diag"
                                >
                                    <span>
                                        Диагональ экрана
                                        {selectedDiags.size > 0 && <i className="fcount">{selectedDiags.size}</i>}
                                    </span>
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M6 9l6 6 6-6" />
                                    </svg>
                                </button>
                                <div className="fgrp-b" id="fg-diag" hidden={!fgrpOpen.diag}>
                                    <div className="chk-grid">
                                        {filterOptions.diagonals.map(d => {
                                            const id = `f-diag-${d.replace(/[^a-zA-Zа-яА-Я0-9]/g, '')}`;
                                            return (
                                                <label key={d} className="chk" htmlFor={id}>
                                                    <input
                                                        type="checkbox"
                                                        id={id}
                                                        data-f="diag"
                                                        value={d}
                                                        checked={selectedDiags.has(d)}
                                                        onChange={() => toggleInSet(selectedDiags, setSelectedDiags, d)}
                                                    />
                                                    <span>{d}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            </section>
                        )}

                        {/* Accordion: Rating */}
                        <section className={`fgrp ${fgrpOpen.rate ? 'open' : ''}`}>
                            <button
                                type="button"
                                className="fgrp-h"
                                onClick={() => toggleFgrp('rate')}
                                aria-expanded={fgrpOpen.rate}
                                aria-controls="fg-rate"
                            >
                                <span>
                                    Рейтинг
                                    {selectedRate > 0 && <i className="fcount">1</i>}
                                </span>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M6 9l6 6 6-6" />
                                </svg>
                            </button>
                            <div className="fgrp-b" id="fg-rate" hidden={!fgrpOpen.rate}>
                                {filterOptions.hasRating ? (
                                    <div className="chk-grid">
                                        {[
                                            { val: 0, label: 'Любой' },
                                            { val: 4, label: 'от 4 ★' },
                                            { val: 4.5, label: 'от 4,5 ★' }
                                        ].map((r) => (
                                            <label key={r.val} className="chk" htmlFor={`fr${r.val}`}>
                                                <input
                                                    type="radio"
                                                    name="frate"
                                                    id={`fr${r.val}`}
                                                    data-f="rate"
                                                    value={r.val}
                                                    checked={selectedRate === r.val}
                                                    onChange={() => {
                                                        setSelectedRate(r.val);
                                                        setShownLimit(PAGE_SIZE);
                                                    }}
                                                />
                                                <span>{r.label}</span>
                                            </label>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="muted" style={{ fontSize: '14px', margin: 0 }}>
                                        Оценки появятся после первых отзывов покупателей.
                                    </p>
                                )}
                            </div>
                        </section>

                        {/* Accordion: Stock */}
                        <section className={`fgrp ${fgrpOpen.stock ? 'open' : ''}`}>
                            <button
                                type="button"
                                className="fgrp-h"
                                onClick={() => toggleFgrp('stock')}
                                aria-expanded={fgrpOpen.stock}
                                aria-controls="fg-stock"
                            >
                                <span>
                                    Наличие
                                    {stockOnly && <i className="fcount">1</i>}
                                </span>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M6 9l6 6 6-6" />
                                </svg>
                            </button>
                            <div className="fgrp-b" id="fg-stock" hidden={!fgrpOpen.stock}>
                                <label className="chk" htmlFor="fstock">
                                    <input
                                        type="checkbox"
                                        id="fstock"
                                        data-f="stock"
                                        checked={stockOnly}
                                        onChange={(e) => {
                                            setStockOnly(e.target.checked);
                                            setShownLimit(PAGE_SIZE);
                                        }}
                                    />
                                    <span>Только в наличии</span>
                                </label>
                            </div>
                        </section>

                        {/* Mobile Apply Button */}
                        <button
                            className="btn btn-ink f-apply"
                            onClick={() => setIsMobileFilterOpen(false)}
                            type="button"
                        >
                            Показать {sortedVariants.length} {plural(sortedVariants.length, ['товар', 'товара', 'товаров'])}
                        </button>
                    </aside>

                    {/* Right Main Area */}
                    <div className="cat-main">
                        {/* Toolbar matching v2.html */}
                        <div className="toolbar">
                            <button
                                className="btn btn-line f-open"
                                onClick={() => setIsMobileFilterOpen(true)}
                                type="button"
                            >
                                Фильтры {activeFiltersCount > 0 ? `· ${activeFiltersCount}` : ''}
                            </button>

                            <div className="c-search" role="search">
                                <label htmlFor="cq" className="sr">Поиск по каталогу</label>
                                <input
                                    id="cq"
                                    name="q"
                                    type="search"
                                    placeholder="Поиск в каталоге"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setShownLimit(PAGE_SIZE);
                                    }}
                                    autoComplete="off"
                                />
                            </div>

                            <span className="tb-n">
                                Показано {shownVariants.length} из {displayItems.length}
                            </span>

                            <label htmlFor="sort" className="tb-sort">
                                Сортировка
                                <select
                                    id="sort"
                                    className="sel"
                                    value={sort}
                                    onChange={(e) => {
                                        setSort(e.target.value);
                                        setShownLimit(PAGE_SIZE);
                                    }}
                                >
                                    <option value="pop">Популярные</option>
                                    <option value="new">Новинки</option>
                                    <option value="asc">Сначала дешевле</option>
                                    <option value="desc">Сначала дороже</option>
                                    <option value="rate">По рейтингу</option>
                                </select>
                            </label>

                            <div className="vt" role="group" aria-label="Вид">
                                <button
                                    onClick={() => setView('grid')}
                                    aria-pressed={view !== 'list'}
                                    aria-label="Сетка"
                                    type="button"
                                >
                                    {GRID_ICON}
                                </button>
                                <button
                                    onClick={() => setView('list')}
                                    aria-pressed={view === 'list'}
                                    aria-label="Список"
                                    type="button"
                                >
                                    {LIST_ICON}
                                </button>
                            </div>
                        </div>

                        {/* Variants Grid matching sku-grid in v2.html */}
                        {shownVariants.length > 0 ? (
                            <>
                                <div className={`grid-p sku-grid ${view === 'list' ? 'list' : ''}`}>
                                    {shownVariants.map((item) => (
                                        <ProductCart key={item.isGrouped ? `g-${item.id}` : `${item.id}-${item.variants?.[0]?.id}-${item.variants?.[0]?.simTypes?.[0]?.simTypeId || ''}`} item={item} />
                                    ))}
                                </div>

                                {/* Pagination / Load more */}
                                {displayItems.length > shownVariants.length && (
                                    <button
                                        className="btn btn-line more"
                                        onClick={() => setShownLimit(prev => prev + PAGE_SIZE)}
                                        style={{ marginTop: '24px' }}
                                        type="button"
                                    >
                                        Показать ещё {Math.min(PAGE_SIZE, displayItems.length - shownVariants.length)}
                                    </button>
                                )}
                            </>
                        ) : (
                            <div className="empty">
                                <h3>Под эти фильтры ничего не подошло</h3>
                                <p>Измените параметры или сбросьте фильтры.</p>
                                <button
                                    className="btn btn-ink"
                                    onClick={resetFilters}
                                    type="button"
                                >
                                    Сбросить фильтры
                                </button>
                            </div>
                        )}

                        {/* Special Order Strip: Не нашли нужное? */}
                        <SpecialOrderStrip />
                    </div>
                </div>
            </div>
        </div>
    );
}
