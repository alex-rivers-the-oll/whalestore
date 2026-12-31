import { BadRequestException } from '@nestjs/common';
import type { CreateLeadDto } from '../lead/dto/create-lead.dto';

const addresses = { bukharest: 'Бухарестская, 94к1', nevsky: 'Невский проспект, д. 150' };
const ids = Object.keys(addresses);

export function validateStores(config: any) {
  const validText = (s: unknown, limit: number, optional = false) =>
    typeof s === 'string' && (optional || !!s.trim()) && s.length <= limit && !/[\r\n<>]/.test(s);
  if (!Array.isArray(config?.points) || config.points.length !== ids.length ||
      typeof config.banner !== 'boolean' || !validText(config.title, 60)) {
    throw new BadRequestException('Укажите оба магазина и заголовок баннера');
  }
  for (const id of ids) {
    const p = config.points.find((point: any) => point?.id === id);
    if (!p || typeof p.active !== 'boolean' || !validText(p.address, 90) || !validText(p.metro, 60)
        || !validText(p.note, 180, true) || !validText(p.hours, 80)) {
      throw new BadRequestException('Проверьте адрес, метро, часы работы и описание магазина');
    }
  }
  if (new Set(config.points.map((p: any) => p.address.trim().toLowerCase())).size !== ids.length) {
    throw new BadRequestException('Укажите разные адреса магазинов');
  }
  return {
    title: config.title.trim(), banner: config.banner,
    points: config.points.map((p: any) => ({
      id: p.id, active: p.active, address: p.address.trim(), metro: p.metro.trim(),
      hours: p.hours.trim(), note: p.note.trim(),
    })),
  };
}

// Resolve the address again before any promo redemption, payment or manager notification.
export function applyPickup(dto: CreateLeadDto, payload: Record<string, any>, config: any) {
  if (payload.deltype !== 'pickup') return;
  const id = payload.pickupId;
  // Old clients without a selector are supported until the first store configuration is saved.
  if (!config?.points && id === undefined) return;
  const point = config?.points
    ? config.points.find((p: any) => p.id === id)
    : (ids.includes(id) ? { active: true, address: addresses[id] } : null);
  if (!point?.active || (payload.pickupAddress && payload.pickupAddress !== point.address)) {
    throw new BadRequestException('Условия самовывоза изменились. Выберите доступный магазин заново.');
  }
  const label = 'Самовывоз — ' + point.address;
  dto.address = payload.pickupAddress = point.address;
  payload.dlv = label;
  const rows = dto.rows.filter(row => row.k !== 'Получение');
  rows.splice(Math.min(3, rows.length), 0, { k: 'Получение', v: label });
  dto.rows = rows;
}
