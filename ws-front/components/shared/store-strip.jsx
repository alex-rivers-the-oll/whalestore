"use client"
import { compactHours } from '@/lib/site-hours'
import { Clock3, MapPin } from 'lucide-react'
import { useStores } from '@/components/shared/stores-provider'
import './store-addresses.css'

export default function StoreStrip({ hideHours = false }) {
    const { points, commonHours } = useStores()
    return (
        <div className="topinfo ws-locations">
            <div className="wrap">
                {points.map(p => (
                    <a key={p.id} href={p.map} target="_blank" rel="noopener noreferrer" title={'м. ' + p.metro}>
                        <MapPin size={15} aria-hidden="true" />
                        {p.address}<span> · м. {p.metro}</span>{!hideHours && !commonHours && <small>{compactHours(p.hours)}</small>}
                    </a>
                ))}
                {!hideHours && commonHours && <span><Clock3 size={15} aria-hidden="true" />{commonHours}</span>}
                <span className="ws-halva">Халва 0-0-36</span>
                <a className="ws-shipping" href="/delivery">Доставка по СПб и России</a>
            </div>
        </div>
    )
}
