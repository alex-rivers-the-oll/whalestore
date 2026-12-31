"use client"
import { useState } from 'react'
import { Check, Copy, MapPin } from 'lucide-react'
import { rememberPickup } from '@/lib/pickup-points.mjs'
import { usePickupPoint } from './use-pickup'
import './store-actions.css'

export function CopyAddress({ point }) {
    const [result, setResult] = useState('')
    const address = 'Санкт-Петербург, ' + point.address
    async function copy() {
        try {
            await navigator.clipboard.writeText(address)
            setResult(address)
        } catch { setResult('manual') }
    }
    return <>
        <button type="button" className="ws-copy" onClick={copy} aria-live="polite">
            {result === address ? <><Check size={16}/>Адрес скопирован</> : <><Copy size={16}/>Копировать адрес</>}
        </button>
        {result === 'manual' && <input aria-label="Скопируйте адрес вручную" readOnly value={address} onFocus={e => e.target.select()} />}
    </>
}

export default function StoreActions({ point }) {
    const chosen = usePickupPoint()
    const selected = chosen?.id === point.id
    return <div className="ws-actions">
        {point.active && <button className="ws-select" type="button" aria-pressed={selected}
            onClick={() => rememberPickup(point.id, point.address)}>
            {selected ? <><Check size={17}/>Выбрано для самовывоза</> : <><MapPin size={17}/>Забрать здесь</>}
        </button>}
        <CopyAddress point={point}/>
    </div>
}
