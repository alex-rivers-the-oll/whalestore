import { pickupPoints } from './pickup-points.mjs'
import { HOURS_TEXT, OPENING_HOURS_SCHEMA, NEVSKY_HOURS, NEVSKY_SCHEMA } from './site-hours.js'

export const openingNote = 'До 31 декабря работаем в режиме технического открытия. Заходите, будем рады вас видеть!'

export function storeConfig(data) {
    const points = pickupPoints.map(base => {
        const p = data?.points?.find?.(item => item?.id === base.id)
        const address = p?.address || base.address
        const metro = p?.metro || base.metro
        const original = address === base.address && metro === base.metro
        const query = encodeURIComponent('Санкт-Петербург, ' + address)
        return {
            id: base.id, address, metro, active: p?.active !== false, original,
            note: p?.note || '', hours: p?.hours || (base.id === 'nevsky' ? NEVSKY_HOURS : HOURS_TEXT),
            map: address === base.address ? base.map : 'https://yandex.ru/maps/2/saint-petersburg/?text=' + query,
            widget: 'https://yandex.ru/map-widget/v1/?text=' + query,
        }
    })
    const count = points.filter(p => p.active).length
    return {
        points, banner: data?.banner !== false, title: data?.title || 'Мы открылись на Невском',
        commonHours: points[0].hours === points[1].hours ? points[0].hours : '',
        count, label: ['Временно недоступен', '1 магазин', '2 магазина'][count],
    }
}

export function storeRoute(point, mode = 'pd', fromMetro = false) {
    const origin = fromMetro ? encodeURIComponent('Санкт-Петербург, метро ' + point.metro) : ''
    const dest = encodeURIComponent('Санкт-Петербург, ' + point.address)
    return 'https://yandex.ru/maps/2/saint-petersburg/?rtext=' + origin + '~' + dest + '&rtt=' + mode
}

export function storeSchema(points, site, common) {
    return points.map(p => {
        const coordinate = new URL(p.map).searchParams.get('pt')
        const [longitude, latitude] = coordinate ? coordinate.split(',').map(Number) : []
        return {
            ...common,
            '@id': site + (p.id === 'bukharest' ? '/#store' : '/#store-' + p.id),
            address: { '@type': 'PostalAddress', streetAddress: p.address, addressLocality: 'Санкт-Петербург', addressCountry: 'RU' },
            hasMap: p.map,
            ...(coordinate && { geo: { '@type': 'GeoCoordinates', latitude, longitude } }),
            ...(p.hours === NEVSKY_HOURS && { openingHours: NEVSKY_SCHEMA }),
            ...(p.hours === HOURS_TEXT && { openingHours: OPENING_HOURS_SCHEMA }),
        }
    })
}
