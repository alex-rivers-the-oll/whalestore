// run: node --test lib/site-hours.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { HOURS_INLINE, HOURS_TEXT, OPENING_HOURS_SCHEMA } from './site-hours.js'

test('one schedule, three spellings', () => {
  assert.equal(HOURS_TEXT, 'Ежедневно с 11:00 до 21:00')
  assert.equal(HOURS_INLINE, 'ежедневно с 11:00 до 21:00')
  assert.equal(OPENING_HOURS_SCHEMA, 'Mo-Su 11:00-21:00')
})

const root = new URL('..', import.meta.url).pathname
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? (['node_modules', '.next'].includes(f) ? [] : walk(p)) : [p] })
const sources = [...walk(join(root, 'app')), ...walk(join(root, 'components')), ...walk(join(root, 'lib'))].filter((f) => /\.(jsx?|mjs)$/.test(f) && !f.includes('(admin)') && !/site-hours|\.test\./.test(f) && !/ copy\./.test(f))

test('no page or component writes the hours by hand any more (they all come from lib/site-hours.js)', () => {
  const offenders = sources.filter((f) => /\b11:00\b|\b21:00\b/.test(readFileSync(f, 'utf8')))
  assert.deepEqual(offenders.map((f) => f.replace(root, '')), [])
})

test('the places that show the hours import them, and the LocalBusiness JSON-LD carries openingHours', () => {
  const file = (p) => readFileSync(join(root, p), 'utf8')
  assert.match(file('lib/store-config.mjs'), /hours: p\?\.hours \|\| .*NEVSKY_HOURS : HOURS_TEXT/)
  for (const p of ['components/shared/store-strip.jsx', 'components/shared/store-picker.jsx',
    'app/(root)/_components/nevsky-banner.jsx', 'app/(root)/_components/nevsky-map.jsx',
    'components/shared/footer.jsx', 'app/(root)/_components/map-block.jsx']) {
    assert.match(file(p), /useStores\(\)/, p)
    assert.match(file(p), /\{(?:point|p)\.hours\}|\{commonHours\}/, p)
  }
  assert.match(file('app/(root)/contacts/page.jsx'), /commonHours.*await readStores/)
  assert.match(file('app/(root)/delivery/main.jsx'), /<PickupChoice/)
  for (const [p, name] of [['app/(root)/warranty/main.jsx', 'HOURS_TEXT'], ['app/(root)/repair/RepairClient.jsx', 'HOURS_INLINE']]) {
    const src = file(p)
    assert.match(src, /from '@\/lib\/site-hours'/, p)
    assert.ok((src.match(new RegExp(`\\{${name}\\}|\\$\\{${name}\\}`, 'g')) || []).length >= 1, `${p} uses ${name}`)
  }
  assert.match(file('app/(root)/layout.jsx'), /storeSchema\(stores.points/)
  assert.match(file('lib/store-config.mjs'), /openingHours: OPENING_HOURS_SCHEMA/)
})
