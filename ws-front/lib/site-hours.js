// Store opening hours — the one place that says when the shop is open. Every page text and the LocalBusiness JSON-LD are built from it.
// The value is the one the shop already published (contacts page, warranty, repair, delivery) and holds in the admin «Тексты и контакты»
// → «Часы работы» («Ежедневно 11:00–21:00»). Change it here when the schedule changes.
export const OPENS = '11:00'
export const CLOSES = '21:00'

/** «Ежедневно с 11:00 до 21:00» */
export const HOURS_TEXT = `Ежедневно с ${OPENS} до ${CLOSES}`
/** «ежедневно с 11:00 до 21:00» — inside a sentence */
export const HOURS_INLINE = `ежедневно с ${OPENS} до ${CLOSES}`
/** schema.org `openingHours`: «Mo-Su 11:00-21:00» */
export const OPENING_HOURS_SCHEMA = `Mo-Su ${OPENS}-${CLOSES}`
