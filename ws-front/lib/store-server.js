import { cache } from 'react'
import { storeConfig } from './store-config.mjs'

// Shared by the server layout and metadata. Older servers return 404 until deployment.
export const readStores = cache(async () => {
    const base = process.env.NEXT_PUBLIC_SERVER_URL
    if (!base) return storeConfig()
    try {
        const response = await fetch(base.replace(/\/$/, '') + '/settings/public/stores', {
            next: { revalidate: 60 }, signal: AbortSignal.timeout(3500),
        })
        if (response.ok) {
            const body = await response.text()
            return storeConfig(body ? JSON.parse(body) : undefined)
        }
    } catch { /* The browser retries in StoresProvider. */ }
    return storeConfig()
})
