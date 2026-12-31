"use client"
import { openingNote } from '@/lib/store-config.mjs'
import { useStores } from '@/components/shared/stores-provider'
import { usePickupPoint } from '@/components/shared/use-pickup'
import { rememberPickup } from '@/lib/pickup-points.mjs'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import './nevsky-banner.css'

export default function NevskyBanner() {
    const { points, banner, title } = useStores()
    const chosen = usePickupPoint()
    const point = points.find(p => p.id === 'nevsky')
    if (!banner) return null
    return (
        <div className="nevsky-strip">
            <div className="wrap">
                <aside className="nv-launch" aria-label={title}>
                    <div className="nv-copy">
                        <h2>{title}</h2>
                        <p className="nv-message">{openingNote}</p>
                        <p>{point.address}<span>м. {point.metro}</span></p>
                    </div>
                    <div className="nv-hours">
                        <span>Режим работы</span>
                        <strong>{point.hours}</strong>
                    </div>
                    <div className="nv-actions">
                        <a href="/contacts#nevsky-map" onClick={event => {
                            if (!event.metaKey && !event.ctrlKey && document.getElementById('nevsky-map')) {
                                event.preventDefault()
                                document.getElementById('nevsky-map').scrollIntoView({ block: 'start' })
                            }
                        }}>Как пройти <ArrowUpRight size={18}/></a>
                        {point.active ? <details>
                            <summary>Как забрать заказ <ChevronDown size={16}/></summary>
                            <div>
                                <p>Выберите Невский здесь или при оформлении заказа. Менеджер свяжется с вами, забронирует устройство и будет ждать вас в магазине.</p>
                                <button type="button" className="nv-select" aria-pressed={chosen?.id === point.id}
                                    onClick={() => rememberPickup(point.id, point.address)}>
                                    {chosen?.id === point.id ? '✓ Выбрано для самовывоза' : 'Забрать здесь'}
                                </button>
                            </div>
                        </details> : <span>Самовывоз временно недоступен</span>}
                    </div>
                </aside>
            </div>
        </div>
    )
}
