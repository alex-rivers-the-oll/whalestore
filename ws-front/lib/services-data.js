// "Настроим устройство для вас" services, ported from v2.html (SVC).
// p = fixed price, pct = % of the devices' price (extended warranty), dev = applies to any device, ipad = tablets only.
export const SVC = [
  { k: 'xwar', n: 'Дополнительная гарантия +1 год', d: 'Ещё 12 месяцев гарантии магазина сверх основной — ремонт или замена за наш счёт', p: 0, pct: 15, dev: true, ic: '<path d="M12 3l7 3v6c0 4-3 7.5-7 9-4-1.5-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/>' },
  { k: 'data', n: 'Перенос данных', d: 'Контакты, фото, переписки и приложения со старого телефона', p: 990, ic: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>' },
  { k: 'bank', n: 'Установка банковских приложений', d: 'Поставим приложения ваших банков и проверим вход', p: 990, ic: '<path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/>' },
  { k: 'wifi', n: 'Настройка вызовов по Wi-Fi', d: 'Звонки через Wi-Fi там, где слабая сотовая связь', p: 1490, ic: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.2" r="1.2" fill="currentColor"/>' },
  { k: 'icloud', n: 'Настройка iCloud', d: 'Apple ID, резервные копии, синхронизация фото и контактов', p: 990, ic: '<path d="M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/>' },
  { k: 'find', n: '«Найти iPhone» — защита от кражи', d: 'Включим «Локатор» и защиту украденного устройства', p: 990, ic: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><circle cx="12" cy="11" r="2.5"/>' },
  { k: 'family', n: 'Настройка семейного доступа', d: 'Общие покупки, подписки и «Экранное время» для детей', p: 990, ic: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5M15 15.2c2.6-.3 4.8 1.2 5.6 4.3"/>' },
  { k: 'office', n: 'Установка Microsoft Office на iPad', d: 'Word, Excel и PowerPoint — готово к работе', p: 4990, ic: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6M9 12h6M9 15h4"/>', ipad: true },
  { k: 'ribbon', n: 'Подарочная лента', d: 'Красиво упакуем, если покупаете в подарок', p: 0, ic: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M12 9v11M4 13h16M12 9c-2-4-6-4-6-1.5S10 9 12 9zM12 9c2-4 6-4 6-1.5S14 9 12 9z"/>' },
]

export const DLV = {
  courier: { n: 'Курьер по Санкт-Петербургу', d: 'в день заказа', c: 690 },
  pickup: { n: 'Самовывоз', d: 'Бухарестская 94к1, сегодня', c: 0 },
  russia: { n: 'По России — СДЭК', d: '2–7 дней, по тарифу', c: 0, tariff: true },
}

export const dlvCostText = (k) => {
  const d = DLV[k] || DLV.pickup
  return d.tariff ? 'по тарифу СДЭК' : (d.c ? `от ${d.c.toLocaleString('ru-RU')} ₽` : 'Бесплатно')
}

// price of one service for the given devices' total (pct services are a share of it)
export const svcPrice = (x, deviceSum) => (x.pct ? Math.ceil((deviceSum * x.pct) / 100 / 10) * 10 : x.p)
