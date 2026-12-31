import test from 'node:test'
import assert from 'node:assert/strict'
import { rememberPickup, savedPickup, selectedPickup } from './pickup-points.mjs'

test('store selection survives checkout navigation and can be changed', async () => {
    const values = new Map()
    globalThis.sessionStorage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }
    try {
        assert.equal(savedPickup(), undefined)
        assert.equal(rememberPickup('nevsky'), true)
        const checkout = await import('./pickup-points.mjs?checkout')
        assert.equal(checkout.savedPickup().address, 'Невский проспект, д. 150')
        assert.equal(checkout.rememberPickup('invalid'), false)
        assert.equal(checkout.savedPickup().id, 'nevsky')
        checkout.rememberPickup('bukharest')
        assert.equal(checkout.savedPickup().address, 'Бухарестская, 94к1')
        assert.equal(selectedPickup('invalid'), undefined)
    } finally {
        delete globalThis.sessionStorage
    }
})

test('moving an active store requires new consent, unrelated edits preserve pickup', async () => {
    const { rememberPickup, savedPickup, resolvePickup, pickupPoints } = await import('./pickup-points.mjs?moved')
    rememberPickup('nevsky')
    const moved = pickupPoints.map(p => ({ ...p, address: p.address + 'а' }))
    assert.equal(resolvePickup(moved, savedPickup()), undefined)
    rememberPickup('nevsky', moved[1].address)
    assert.equal(resolvePickup(moved, savedPickup()).id, 'nevsky')
    moved[1].active = false
    assert.equal(resolvePickup(moved, savedPickup()), undefined)
})
