"use client"
import StoreActions from '@/components/shared/store-actions'
import { useStores } from '@/components/shared/stores-provider'
import { openingNote, storeRoute } from '@/lib/store-config.mjs'
import { Footprints, Navigation, ArrowUpRight } from 'lucide-react'
import './nevsky-map.css'

export default function NevskyMap() {
    const { points, banner } = useStores()
    const point = points.find(p => p.id === 'nevsky')
    return (
        <div className="map-grid" id="nevsky-map">
            <iframe title={point.address + " на Яндекс Картах"} loading="lazy"
                src={point.original ? "https://yandex.ru/map-widget/v1/?ll=30.372965%2C59.928298&pt=30.372965%2C59.928298&z=17" : point.widget} />
            <div className="box">
                <span className="eyebrow">Магазин</span>
                <a className="addr-big" href={point.map} target="_blank" rel="noopener noreferrer">{point.address} <ArrowUpRight size={20}/></a>
                <strong>{point.hours}</strong>
                {banner && <p>{openingNote}</p>}
                {!point.active && <small>Самовывоз временно недоступен</small>}
                {point.note && <p>{point.note}</p>}
                {point.original ? <p>От метро «{point.metro}» идите по чётной стороне Невского проспекта в сторону площади Александра Невского до дома 150.</p> : <p>м. {point.metro}</p>}
                <StoreActions point={point} />
                <a className="btn btn-accent" href={storeRoute(point, 'pd', true)} target="_blank" rel="noopener noreferrer"><Footprints size={18}/>Пешком от метро</a>
                <a className="btn btn-line" href={storeRoute(point)} target="_blank" rel="noopener noreferrer"><Navigation size={17}/>От моего местоположения</a>
            </div>
        </div>
    )
}
