"use client"
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { axiosClient } from '@/http/axios'
import { storeConfig } from '@/lib/store-config.mjs'

const Stores = createContext(storeConfig())
export const useStores = () => useContext(Stores)

export default function StoresProvider({ children, initial }) {
    const [config, setConfig] = useState(() => initial || storeConfig())
    const request = useRef(0)
    const refresh = useCallback(async () => {
        if (document.hidden) return
        const id = ++request.current
        try {
            const { data } = await axiosClient.get('/settings/public/stores', { timeout: 8000 })
            if (id === request.current) setConfig(storeConfig(data))
        } catch { /* Keep the last known schedule. The server verifies pickup at checkout. */ }
    }, [])
    useEffect(() => {
        refresh()
        const timer = setInterval(refresh, 60000)
        document.addEventListener('visibilitychange', refresh)
        return () => {
            request.current++
            clearInterval(timer)
            document.removeEventListener('visibilitychange', refresh)
        }
    }, [refresh])
    return <Stores.Provider value={{ ...config, refresh }}>{children}</Stores.Provider>
}

export function StoreContacts() {
    const { points } = useStores()
    return points.map(p => <div key={p.id}>
        <a className="addr-link dark" href={p.map} target="_blank" rel="noopener noreferrer">{p.address}</a>
        <div className="muted">м. {p.metro} · {p.hours}</div>
        {!p.active && <small>Самовывоз временно недоступен</small>}
    </div>)
}
