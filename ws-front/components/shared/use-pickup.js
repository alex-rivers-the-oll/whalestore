"use client"
import { useSyncExternalStore } from 'react'
import { savedPickup, resolvePickup } from '@/lib/pickup-points.mjs'
import { useStores } from '@/components/shared/stores-provider'

function subscribe(refresh) {
    window.addEventListener('whale:pickup', refresh)
    return () => window.removeEventListener('whale:pickup', refresh)
}

export function useSavedPickup() {
    return useSyncExternalStore(subscribe, savedPickup, () => undefined)
}

export function usePickupPoint() {
    return resolvePickup(useStores().points, useSavedPickup())
}
