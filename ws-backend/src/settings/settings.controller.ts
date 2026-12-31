import { validateStores } from './stores';
import { BadRequestException, Body, Controller, ForbiddenException, Get, NotFoundException, Param, Put, Req, UseGuards } from '@nestjs/common';
import { AuditService } from 'src/staff/audit.service';
import { canAccess, SECTION_TITLES } from 'src/staff/sections';
import { StaffGuard } from 'src/staff/staff.guard';
import { SETTING_KEYS, toPublic } from './settings.keys';
import { validCategoryMarkup } from 'src/lead/order-check';
import { SettingsService } from './settings.service';

const SETTING_LABEL: Record<string, string> = { price: 'наценки и оплата', tradein: 'суммы трейд-ина', svc: 'услуги', content: 'тексты и контакты', home: 'витрина', delivery: 'доставка', faq: 'вопросы и ответы', bot: 'консультант', seo: 'SEO', legal: 'документы и реквизиты', repair: 'ремонт', so: 'под заказ', acckinds: 'виды аксессуаров', accphones: 'телефоны для аксессуаров', stores: 'магазины и самовывоз', pickup: 'блок про самовывоз', tg: 'прайсы из Telegram', notify: 'заявки в Telegram', exports: 'выгрузки', feeds: 'источники каталога' };

@Controller('settings')
export class SettingsController {
  constructor(private settings: SettingsService, private audit: AuditService) { }

  // для сайта: все публичные настройки одним запросом
  @Get('public')
  publicAll() {
    return this.settings.publicAll();
  }

  @Get('public/:key')
  async publicOne(@Param('key') key: string) {
    if (!SETTING_KEYS[key]?.public) throw new NotFoundException();
    return toPublic(key, await this.settings.get(key));
  }

  // для админки
  @Get(':key')
  @UseGuards(StaffGuard)
  async one(@Param('key') key: string, @Req() req: any) {
    const def = SETTING_KEYS[key];
    if (!def) throw new NotFoundException();
    if (!canAccess(req.admin.role, def.section)) throw new ForbiddenException('Нет доступа к этому разделу');
    return this.settings.get(key);
  }

  @Put(':key')
  @UseGuards(StaffGuard)
  async save(@Param('key') key: string, @Body() body: { value: any }, @Req() req: any) {
    const def = SETTING_KEYS[key];
    if (!def) throw new NotFoundException();
    if (!canAccess(req.admin.role, def.section)) throw new ForbiddenException('Нет доступа к этому разделу');
    if (body?.value === undefined || body.value === null || typeof body.value !== 'object') throw new BadRequestException('Ожидается { value: объект или массив }');
    if (key === 'stores') body.value = validateStores(body.value);
    const cats = key === 'price' ? body.value.dolyamiCategoryMarkup : undefined;
    if (cats !== undefined && (cats === null || typeof cats !== 'object' || Array.isArray(cats) || Object.entries(cats).some(([id, pct]) => !validCategoryMarkup(id, pct)))) {
      throw new BadRequestException('Долями по категориям: наценка — число от 0 до 100 для каждой категории');
    }
    const value = await this.settings.set(key, body.value, req.admin.username);
    await this.audit.log(req.admin.name || req.admin.username, SECTION_TITLES[def.section] || def.section, `Сохранил настройки: ${SETTING_LABEL[key] || key}`);
    return value;
  }
}
