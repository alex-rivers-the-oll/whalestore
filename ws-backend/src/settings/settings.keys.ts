// Ключи настроек сайта. section — раздел админки (для проверки роли), public — можно ли отдавать сайту без входа.
export const SETTING_KEYS: Record<string, { section: string; public: boolean }> = {
  price: { section: 'price', public: true },       // способы оплаты и наценки, округление
  tradein: { section: 'trade', public: true },     // таблицы оценки трейд-ина
  svc: { section: 'svc', public: true },           // «Настроим устройство для вас»
  content: { section: 'content', public: true },   // тексты и контакты
  home: { section: 'show', public: true },         // блоки главной и их порядок
  delivery: { section: 'delivery', public: true },
  faq: { section: 'faq', public: true },
  bot: { section: 'faq', public: true },           // для сайта отдаём только приветствие
  seo: { section: 'seo', public: true },
  legal: { section: 'docs', public: true },        // оферта, политика, согласие, реквизиты
  repair: { section: 'repair', public: true },
  acckinds: { section: 'acc', public: true },      // виды внутри типа аксессуара: { kinds: [{ id, sub, name }] }
  accphones: { section: 'acc', public: true },     // телефоны для подбора аксессуаров: { phones: [[ключ, название]] }
  so: { section: 'content', public: true },        // «привезти под заказ»: срок и предоплата
  stores: { section: 'content', public: true },
  pickup: { section: 'content', public: true },    // блок «Как забрать в магазине» на странице товара
  tg: { section: 'tg', public: false },            // прайсы из Telegram (токен!)
  notify: { section: 'notify', public: false },    // Telegram-уведомления о заявках (токен!)
  exports: { section: 'exports', public: false },  // Авито / Яндекс Бизнес
  productfeed: { section: 'feed', public: false }, // фид товаров: CSV / XML / YML
  feeds: { section: 'set', public: false },        // источники каталога
};

// из публичного ответа убираем лишнее
export const toPublic = (key: string, value: any) => {
  if (key === 'bot') return { greet: value?.greet || '' };
  // наценки «Долями» по категориям — только для сервера (POST /lead/dolyami-quote), покупатель видит итоговую цену
  if (key === 'price' && value && typeof value === 'object' && !Array.isArray(value)) {
    const { dolyamiCategoryMarkup, ...rest } = value;
    return rest;
  }
  return value;
};
