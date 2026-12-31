import { applyPickup, validateStores } from './stores';

const points = ['nevsky', 'bukharest'].map(id => ({
  id, active: true, address: id, metro: 'Метро', hours: 'Ежедневно', note: '',
}));
const config = { title: 'Вэйл Стор', banner: true, points };
const dto = () => ({ rows: [{ k: 'Получение', v: 'old' }] } as any);
test('validates both addresses and prevents duplicates', () => {
  validateStores(config);
  expect(() => validateStores({ ...config, points: [points[0], points[0]] })).toThrow();
  expect(() => validateStores({ ...config, points: points.map(p => ({ ...p, address: '' })) })).toThrow();
});
test.each(points)('one canonical address in order, CRM and Telegram for $id', p => {
  const order = dto();
  const data: any = { deltype: 'pickup', pickupId: p.id, dlv: 'wrong' };
  applyPickup(order, data, config);
  expect(order.address).toBe(p.address);
  expect(data.pickupAddress).toBe(p.address);
  expect(data.dlv).toBe('Самовывоз — ' + p.address);
  expect(order.rows).toEqual([{ k: 'Получение', v: data.dlv }]);
});
test('rejects closed, missing, unknown or changed pickup points', () => {
  const data = { deltype: 'pickup', pickupId: 'nevsky' };
  expect(() => applyPickup(dto(), data, { points: [{ ...points[0], active: false }] })).toThrow();
  for (const pickupId of [undefined, 'unknown']) {
    expect(() => applyPickup(dto(), { ...data, pickupId }, config)).toThrow();
  }
  expect(() => applyPickup(dto(), { ...data, pickupAddress: 'old' }, config)).toThrow();
});
test('leaves couriers untouched and supports both default locations', () => {
  const order = dto();
  applyPickup(order, { deltype: 'courier' }, config);
  expect(order.address).toBeUndefined();
  applyPickup(order, { deltype: 'pickup', pickupId: 'nevsky' }, null);
  expect(order.address).toContain('150');
});
test('saves only public fields and trims addresses', () => {
  const clean = validateStores({ ...config, extra: true, points: points.map(p => ({ ...p, address: ' ' + p.address, extra: true })) });
  expect(clean).toEqual(config);
});

test('checkout can bypass a cached point after a different server updates it', async () => {
  const { SettingsService } = await import('./settings.service');
  const findUnique = jest.fn().mockResolvedValueOnce({ value: config }).mockResolvedValueOnce({
    value: { ...config, points: points.map(p => ({ ...p, active: false })) },
  });
  const settings = new SettingsService({ siteSetting: { findUnique } } as any);
  await settings.get('stores');
  const updated = await settings.get('stores', null, true);
  expect(() => applyPickup(dto(), { deltype: 'pickup', pickupId: 'nevsky' }, updated)).toThrow();
});
