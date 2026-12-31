import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma.service';
import { SETTING_KEYS, toPublic } from './settings.keys';

@Injectable()
export class SettingsService {
  private cache = new Map<string, { at: number; value: any }>();

  constructor(private prisma: PrismaService) { }

  async get<T = any>(key: string, fallback: T = null as any, fresh = false): Promise<T> {
    const hit = this.cache.get(key);
    if (!fresh && hit && Date.now() - hit.at < 15_000) return hit.value;
    const row = await this.prisma.siteSetting.findUnique({ where: { key } });
    const value = row ? (row.value as any) : fallback;
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }

  async set(key: string, value: any, by?: string) {
    const row = await this.prisma.siteSetting.upsert({ where: { key }, update: { value, updatedBy: by }, create: { key, value, updatedBy: by } });
    this.cache.delete(key);
    return row.value;
  }

  // всё, что можно показывать на сайте
  async publicAll() {
    const keys = Object.keys(SETTING_KEYS).filter(k => SETTING_KEYS[k].public);
    const rows = await this.prisma.siteSetting.findMany({ where: { key: { in: keys } } });
    const out: Record<string, any> = {};
    for (const r of rows) out[r.key] = toPublic(r.key, r.value);
    return out;
  }
}
