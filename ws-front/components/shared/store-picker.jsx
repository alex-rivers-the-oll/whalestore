import { Check, ArrowUpRight, Clock3 } from 'lucide-react'
import { useStores } from '@/components/shared/stores-provider'
import { resolvePickup } from '@/lib/pickup-points.mjs'
import { CopyAddress } from './store-actions'
import './pickup-choice.css'

export default function StorePicker({ saved, onChange, compact = false }) {
    const { points, commonHours, count } = useStores()
    const current = resolvePickup(points, saved)
    return (
        <div className="ws-picker" role="group" aria-label="Выбор магазина для всего заказа">
            {!compact && <div className="ws-picker-title">Где вам удобно забрать заказ?</div>}
            {!count ? <p role="status">Самовывоз временно недоступен. Выберите доставку.</p> :
                saved && !current && <p role="status">Адрес или доступность магазина изменились. Выберите точку заново.</p>}
            {points.map(p => (
                <button type="button" className="ws-point" key={p.id} data-store={p.id}
                    aria-pressed={p.id === current?.id} disabled={!p.active} onClick={() => onChange(p.id, p.address)}>
                    <span className="ws-tick">{p.id === current?.id && <Check size={14} strokeWidth={3} />}</span>
                    <span><strong>{p.address}</strong>
                        <small><i aria-hidden="true" />м. {p.metro}</small>
                        {!commonHours && <small>{p.hours}</small>}
                        {p.note && <small>{p.note}</small>}
                    </span>
                    {!p.active && <small>Недоступно</small>}
                </button>
            ))}
            <div className="ws-picker-foot">
                {commonHours && <span><Clock3 size={15}/>{commonHours}</span>}
                {current && <CopyAddress key={current.address} point={current} />}
                {current && <a target="_blank" rel="noopener noreferrer" href={current.map}>На карте <ArrowUpRight size={15}/></a>}
            </div>
            {count > 0 && <small>Один магазин для всего заказа</small>}
        </div>
    )
}
