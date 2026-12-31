"use client"
import { rememberPickup, resolvePickup } from '@/lib/pickup-points.mjs'
import { useStores } from './stores-provider'
import { useSavedPickup } from './use-pickup'
import StorePicker from './store-picker'
export { usePickupPoint } from './use-pickup'

export default function PickupChoice({ compact = false }) {
    const { label } = useStores()
    const saved = useSavedPickup()
    const chosen = resolvePickup(useStores().points, saved)
    const options = <StorePicker saved={saved} onChange={rememberPickup} compact={compact} />
    if (!compact) return options
    return (
        <details className="store-details">
            <summary>{chosen ? 'Самовывоз · ' + chosen.address : 'Самовывоз · ' + label}</summary>
            {options}
        </details>
    )
}
