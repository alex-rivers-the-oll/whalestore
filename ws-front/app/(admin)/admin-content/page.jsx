"use client"
import { Card, Loading, useSetting } from "@/components/admin/kit"
import { PICKUP_DEFAULT } from "@/components/shared/pickup-note"

// «Как забрать в магазине» on the product page (setting "pickup")
function PickupCard() {
  const { value, loading, update } = useSetting("pickup", PICKUP_DEFAULT)
  if (loading || !value) return <Loading />
  const p = { ...PICKUP_DEFAULT, ...value }
  const f = (k, label, ta) => (
    <label className="fld">{label}
      {ta ? <textarea className="in" value={p[k] ?? ""} onChange={(e) => update(x => { x[k] = e.target.value })} />
        : <input className="in" value={p[k] ?? ""} onChange={(e) => update(x => { x[k] = e.target.value })} />}
    </label>
  )
  return (
    <Card title="Как забрать в магазине" right={<span className="tgl"><input type="checkbox" checked={p.on !== false} onChange={(e) => update(x => { x.on = e.target.checked }, true)} aria-label="Показывать блок «Как забрать в магазине»" /><i></i></span>}>
      <p className="muted">Блок на странице товара под статусом наличия. Телефон, адрес и часы здесь отдельные от «Контактов».</p>
      {f("title", "Заголовок")}{f("text", "Текст", true)}
      <div className="grid2">{f("phone", "Телефон")}{f("address", "Адрес")}{f("hours", "Часы работы")}</div>
    </Card>
  )
}

export default function Content() {
  const { value: c, loading, update } = useSetting("content", {})
  if (loading || !c) return <Loading />
  const f = (k, label, ta, ph) => (
    <label className="fld" key={k}>{label}
      {ta ? <textarea className="in" value={c[k] ?? ""} placeholder={ph || ""} onChange={(e) => update(x => { x[k] = e.target.value })} />
        : <input className="in" value={c[k] ?? ""} placeholder={ph || ""} onChange={(e) => update(x => { x[k] = k === "courier" ? Number(e.target.value.replace(/\D/g, "")) || 0 : e.target.value })} />}
    </label>
  )
  return (
    <>
      <div className="grid2">
        <Card title="Первый экран">{f("slogan", "Слоган")}{f("pill", "Плашка «Новинка»")}{f("lead", "Подзаголовок", true)}</Card>
        <Card title="Контакты">{f("phone", "Телефон")}{f("addr", "Адрес магазина")}{f("hours", "Часы работы", false, "Ежедневно 11:00–21:00")}{f("courier", "Курьер по СПб, от ₽")}</Card>
      </div>
      <Card title="Мессенджеры">
        <p className="muted">Кнопки WhatsApp и MAX на сайте: в чате консультанта, меню, подвале, контактах и на странице ремонта.</p>
        <div className="grid2">{f("wa", "WhatsApp — ссылка", false, "https://wa.me/79675368903")}{f("max", "MAX — ссылка на профиль или канал", false, "https://max.ru/…")}</div>
        {!c.max && <span className="hint">Пока ссылки на MAX нет, кнопка на сайте подсказывает, что её нужно добавить.</span>}
      </Card>
      <PickupCard />
      <Card title="Подписи и сноски">{f("priceNote", "Подпись под ценой", true)}{f("halvaNote", "Сноска о рассрочке Халва", true, "Условия рассрочки и банк-партнёр")}</Card>
    </>
  )
}
