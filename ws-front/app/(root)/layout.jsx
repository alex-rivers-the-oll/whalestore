import dynamic from 'next/dynamic';
import '../site.css';

import Header from "@/components/shared/header";
import Footer from "@/components/shared/footer";
import { Toaster } from "@/components/ui/sonner";
import StickBtn from "@/components/shared/btns";
import { OPENING_HOURS_SCHEMA } from "@/lib/site-hours";
import { SITE_URL, withSeo, ldJson } from "@/lib/seo";
import { SHOW_SEO_CODES } from "@/lib/seo-codes";

const PopupInitializer = dynamic(() => import("./_components/PopupInitializer"));
const Popap = dynamic(() => import("./_components/popap"));
import MobileNav from "@/components/shared/mobile-nav";
import CompareBar from "@/components/shared/compare-bar";
import HashScroll from "@/components/shared/hash-scroll";
import DeferredUi from "@/components/shared/deferred-ui";
import SiteNotices from "@/components/shared/site-notices";


// the default <head>; every page replaces title / description / og / twitter / canonical with its own (lib/seo.js)
const baseMeta = {
    title: "Магазин оригинальной техники в Санкт-Петербурге | Whale store",
    description: "Whale store - Магазин оригинальной техники с доставкой в Санкт-Петербурге! Заказывайте выгодно у нас.",
    ...(SHOW_SEO_CODES && {
        verification: {
            google: "yEPuqqJ8Y0vMocUmH5g-Eu0MMXgJHQltQK9iy-7LAXk",
            yandex: "b34d64c120a85a6d",
        },
    }),
}

export const metadata = { metadataBase: new URL(SITE_URL), ...withSeo(baseMeta, "/") }

export default function RootLayout({
    children,
}) {
    // the shop as a place on the map: same address, phone, hours and accounts as the header / footer / contacts page
    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "ElectronicsStore",
        "@id": `${SITE_URL}/#store`,
        "name": "Whale Store",
        "alternateName": ["Вэйл Стор", "Whale store"],
        "url": SITE_URL,
        "logo": `${SITE_URL}/logo-4.png`,
        "image": `${SITE_URL}/og-image.png`,
        "telephone": "+79675368903",
        "email": "whalestorespb@yandex.ru",
        "openingHours": OPENING_HOURS_SCHEMA,
        "address": {
            "@type": "PostalAddress",
            "streetAddress": "ул. Бухарестская, д. 94, корп. 1",
            "addressLocality": "Санкт-Петербург",
            "addressCountry": "RU"
        },
        "geo": { "@type": "GeoCoordinates", "latitude": 59.861169, "longitude": 30.391443 },
        "hasMap": "https://yandex.ru/maps/2/saint-petersburg/?pt=30.391443,59.861169&z=17&l=map",
        "sameAs": [
            "https://t.me/whalestoreru",
            "https://vk.com/whalestoreru",
            "https://www.avito.ru/brands/i239533097"
        ]
    };

    return (
        <div>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: ldJson(jsonLd) }}
            />
            <div className="antialiased min-h-screen flex flex-col">
                <Header />
                
                <main>{children}</main>
                <Footer />
                
                <MobileNav />
                <CompareBar />
                <HashScroll />
                <DeferredUi />
                <SiteNotices />

                <Toaster
                    position="bottom-center"
                    expand={false}
                    visibleToasts={1}
                    duration={2600}
                    toastOptions={{
                        unstyled: true,
                        classNames: {
                            toast: "wh-toast",
                            title: "wh-toast-t",
                            description: "wh-toast-d",
                            actionButton: "wh-toast-a",
                            cancelButton: "wh-toast-a",
                        },
                    }}
                />
            </div>
        </div>
    );
}