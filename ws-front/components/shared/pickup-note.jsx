"use client"
// Блок «Как забрать в магазине» на странице товара.
// Текст правится в админке (настройка «pickup», раздел «Тексты и контакты»); пока её нет — значения ниже.
import useSiteSetting from '@/lib/use-site-setting'
import { TELEGRAM_CONTACT_URL } from '@/lib/site-links'
import { MapPin, Phone, Send, Store } from 'lucide-react'
import './pickup-note.css'

export const PICKUP_DEFAULT = {
  on: true,
  title: 'Как забрать в магазине',
  text: 'Оформите заказ на сайте или позвоните перед выездом — проверим наличие и забронируем товар до вашего приезда.',
  phone: '+7 (967) 536-89-03',
  address: 'Бухарестская 94к1',
  hours: '11:00–21:00',
}

const usePickup = () => ({ ...PICKUP_DEFAULT, ...(useSiteSetting('pickup', PICKUP_DEFAULT) || {}) })

const NEW_PICKUP_TITLE = 'Самовывоз из магазина'
const NEW_PICKUP_TEXT = 'Оформите заказ на сайте или свяжитесь с нами перед выездом — подтвердим наличие и забронируем товар для вас.'
const LEGACY_PICKUP_TEXT = 'Оформите заказ на сайте или позвоните перед выездом — проверим наличие и отложим товар до вашего приезда.'

export function PickupBox({ isUsed, telegramProduct }) {
  const p = usePickup()
  if (!p.on) return null
  const title = !isUsed && p.title === PICKUP_DEFAULT.title ? NEW_PICKUP_TITLE : p.title
  const text = !isUsed && [PICKUP_DEFAULT.text, LEGACY_PICKUP_TEXT].includes(p.text) ? NEW_PICKUP_TEXT : p.text
  const tel = String(p.phone || '').replace(/[^\d+]/g, '')
  const telegramDraft = telegramProduct && `Здравствуйте! Подскажите, пожалуйста, есть ли в наличии ${telegramProduct}? Можно забронировать для самовывоза?`
  const telegramHref = telegramDraft ? `${TELEGRAM_CONTACT_URL}?text=${encodeURIComponent(telegramDraft)}` : TELEGRAM_CONTACT_URL
  return (
    <aside className="pk-box" aria-label={title || 'Самовывоз'}>
      <span className="pk-ic" aria-hidden="true">
        <Store size={22} strokeWidth={1.8} />
      </span>
      <div className="pk-t">
        {title && <h2>{title}</h2>}
        {text && <p>{text}</p>}
        {(tel || !isUsed) && (
          <div className="pk-actions">
            {tel && <a className="btn btn-ink pk-phone" href={`tel:${tel}`}><Phone size={17} aria-hidden="true" />{p.phone}</a>}
            {!isUsed && <a className="btn btn-white pk-telegram" href={telegramHref} target="_blank" rel="noopener"><Send size={16} aria-hidden="true" />Telegram</a>}
          </div>
        )}
        {p.address && <p className="pk-address"><MapPin size={15} aria-hidden="true" /><span>{p.address}{p.hours ? `, ${p.hours}` : ''}</span></p>}
      </div>
    </aside>
  )
}
