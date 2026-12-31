"use client"
import { useEffect, useState } from 'react'
import { api, Card, Loading } from './kit'
import { openingNote, storeConfig } from '@/lib/store-config.mjs'

const fields = [
  ['address', 'Адрес', 90], ['metro', 'Метро', 60],
  ['hours', 'Режим работы', 80], ['note', 'Как найти вход (необязательно)', 180],
]

function editable(data) {
  const { title, banner, points } = storeConfig(data)
  return { title, banner, points: points.map(({ id, active, address, metro, hours, note }) =>
    ({ id, active, address, metro, hours, note })) }
}

export default function StoreSettings() {
  const [saved, setSaved] = useState()
  const [draft, setDraft] = useState()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let live = true
    api.get('/settings/stores').then(({ data }) => {
      if (!live) return
      const value = editable(data)
      setSaved(value)
      setDraft(value)
    }).catch(() => { if (live) setMessage('Не удалось загрузить магазины') })
    return () => { live = false }
  }, [retry])

  if (!draft) return message ? <Card title="Магазины и самовывоз">{message} <button className="btn" onClick={() => { setMessage(''); setRetry(retry + 1) }}>Повторить</button></Card> : <Loading />
  const change = patch => { setMessage(''); setDraft({ ...draft, ...patch }) }
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft)
  const preview = storeConfig(draft)
  async function save(e) {
    e.preventDefault()
    if (busy || !dirty) return
    const value = { ...draft, title: draft.title.trim(), points: draft.points.map(p =>
      ({ ...p, ...Object.fromEntries(fields.map(([key]) => [key, p[key].trim()])) })) }
    if (!value.title || value.points.some(p => !p.address || !p.metro || !p.hours)) return setMessage('Заполните заголовок, адреса, метро и часы работы.')
    if (value.points[0].address.toLowerCase() === value.points[1].address.toLowerCase()) return setMessage('Адреса магазинов должны отличаться.')
    setBusy(true)
    try {
      await api.put('/settings/stores', { value })
      setSaved(value)
      setDraft(value)
      setMessage('Изменения сохранены')
    } catch (error) {
      const reason = error.response?.data?.message
      setMessage(typeof reason === 'string' ? reason : 'Не удалось сохранить. Проверьте соединение и повторите.')
    } finally { setBusy(false) }
  }
  return <Card title="Магазины и самовывоз">
    <form onSubmit={save}>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0, display: 'grid', gap: 16 }}>
        <div className="grid2">
          {draft.points.map((point, index) => {
            const update = patch => change({ points: draft.points.map(p => p === point ? { ...p, ...patch } : p) })
            return <div key={point.id} style={{ border: '1px solid #dce3ed', borderRadius: 16, padding: 16, minWidth: 0 }}>
              <b>{saved.points[index].address}</b>
              {fields.map(([key, label, max]) => <label className="fld" key={key}>{label}
                <input className="in" maxLength={max} required={key !== 'note'} value={point[key]} onChange={e => update({ [key]: e.target.value })}/>
              </label>)}
              <label><input type="checkbox" checked={point.active} onChange={e => update({ active: e.target.checked })}/> Принимать заказы на самовывоз</label>
              <p><a href={preview.points[index].map} target="_blank" rel="noopener noreferrer">Проверить адрес на карте ↗</a></p>
            </div>
          })}
        </div>
        {!preview.count && <strong role="alert">Самовывоз будет отключён в обоих магазинах. Проверьте, что в разделе «Доставка» включён хотя бы один способ получения.</strong>}
        <label><input type="checkbox" checked={draft.banner} onChange={e => change({ banner: e.target.checked })}/> Показывать объявление о техническом открытии второго магазина</label>
        <label className="fld">Заголовок баннера<input className="in" value={draft.title} required maxLength={60} onChange={e => change({ title: e.target.value })}/></label>
        {draft.banner && <div style={{ background: '#dceeff', color: '#10294b', padding: 20, borderRadius: 10, overflowWrap: 'anywhere' }}>
          <div style={{ fontSize: 24, fontWeight: 600, marginBlock: 6 }}>{draft.title}</div>
          <p>{openingNote}</p>
          {draft.points[1].address} · м. {draft.points[1].metro}
          <div>{draft.points[1].hours}</div>
          {!draft.points[1].active && <div>Самовывоз временно недоступен</div>}
        </div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <button type="submit" className="btn" disabled={!dirty}>{busy ? 'Сохраняем…' : 'Сохранить магазины'}</button>
          <button type="button" className="btn ghost" disabled={!dirty} onClick={() => { setDraft(saved); setMessage('') }}>Отменить</button>
          <span role="status">{message || (dirty ? 'Есть несохранённые изменения' : '')}</span>
        </div>
      </fieldset>
    </form>
  </Card>
}
