import { createContext, ReactNode, useContext, useEffect } from 'react';

export type AppLang = 'uk';

const LANG_STORAGE_KEY = 'sv09_ui_lang';

const MESSAGES = {
  uk: {
    'nav.home': 'Огляд',
    'nav.telegram': 'Жива стрічка',
    'nav.voting': 'Голосування',
    'nav.results': 'Таблиця',
    'nav.records': 'Рекорди',
    'nav.extras': 'Інтерактив',
    'nav.map': 'Карта',
    'nav.profiles': 'Профілі',
    'nav.chats': 'Чати',
    'nav.archive': 'Архів',
    'nav.history': 'Історія',
    'nav.complaints': 'Скарги',
    'nav.admin': 'Адмін',
    'action.signIn': 'Увійти',
    'action.signOut': 'Вийти',
    'action.menu': 'Меню',
    'action.close': 'Закрити',
    'action.presentation': 'Презентація',
    'action.exitPresentation': 'Вийти з презентації',
    'action.toTop': 'Вгору',
    'action.quickMenu': 'Швидке меню',
    'action.themeLight': 'Світла тема',
    'action.themeDark': 'Темна тема',
    'action.cancel': 'Скасувати',
    'action.confirm': 'Підтвердити',
    'action.reset': 'Скинути',
    'badge.new': 'Нове',
    'badge.updated': 'Оновлено',
    'fact.title': 'Випадковий факт сезону',
    'fact.next': 'Ще факт',
    'notFound.badge': 'ПОМИЛКА 404',
    'notFound.title': 'Цю сцену не знайдено',
    'notFound.subtitle':
      'Схоже, посилання застаріло або цієї сторінки конкурсу більше не існує. Поверніться до поточного сезону!',
    'notFound.cta': 'Повернутися до поточного сезону',
    'confirm.clearVotes': 'Точно видалити всі оцінки?',
    'confirm.clearVotesDesc':
      'Цю дію не можна скасувати. Усі виставлені бали у поточному списку буде очищено.',
    'analytics.tab': 'Аналітика',
    'analytics.affinity': 'Матриця симпатій',
    'analytics.stability': 'Індекс стабільності',
    'analytics.juryVsTele': 'Журі vs Глядачі',
    'analytics.status': 'Статус «Отримано / Не отримано»',
    'status.received': 'Отримано',
    'status.pending': 'Не отримано',
    'extras.posters': 'Афіші 9:16',
    'extras.quizzes': 'Вікторини',
    'extras.predictions': 'Турнір прогнозів',
    'extras.vibe': 'Вайб конкурсу',
    'history.runningOrder': 'Порядок виступів',
    'admin.quizzes': 'Вікторини',
  },
} as const;

export type I18nKey = keyof typeof MESSAGES.uk;

interface I18nContextValue {
  lang: AppLang;
  t: (key: I18nKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'uk',
  t: (key) => MESSAGES.uk[key],
});

export function I18nProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = 'uk';
    try {
      window.localStorage.removeItem(LANG_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = (key: I18nKey): string => MESSAGES.uk[key] || key;

  return (
    <I18nContext.Provider value={{ lang: 'uk', t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
