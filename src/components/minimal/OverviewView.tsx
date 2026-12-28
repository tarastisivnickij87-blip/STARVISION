import { ArrowRight, Globe, Globe2, Newspaper, Palette, Pin, Radio, Sparkles, Trophy } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { formatTimestamp } from '../../lib/firestoreTypes';
import { ScrollReveal } from '../ScrollReveal';
import { EventCountdownCard } from './EventCountdownCard';
import type { ExtrasSubTab } from './InteractiveExtrasView';

export type NavTab =
  | 'home'
  | 'map'
  | 'archive'
  | 'countries'
  | 'profiles'
  | 'contests'
  | 'records'
  | 'extras'
  | 'telegram'
  | 'chats'
  | 'voting'
  | 'results'
  | 'complaints'
  | 'admin';

interface OverviewViewProps {
  onNavigate: (tab: NavTab, contestsSubTab?: 'contests' | 'news', extrasSubTab?: ExtrasSubTab) => void;
  onSignIn: () => void;
  onOpenTheme: () => void;
  onOpenTelegramAdmin?: () => void;
  onOpenCountdownSettings?: () => void;
}

export function OverviewView({
  onNavigate,
  onSignIn,
  onOpenTheme,
  onOpenTelegramAdmin,
  onOpenCountdownSettings,
}: OverviewViewProps) {
  const {
    user,
    isAdmin,
    config,
    countries,
    contests,
    news,
  } = useFirebase();

  const topNews = news.slice(0, 3);

  return (
    <div className="space-y-10 pb-16">
      {/* Transparent Liquid Glass Hero with integrated News */}
      <section className="min-card rounded-3xl p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-5">
            <div className="sv-stagger-1 text-xs font-semibold tracking-wide text-[var(--accent)] flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>Міжнародний музичний конкурс</span>
              <span className="text-[var(--ink-muted)]">·</span>
              <span className="text-[var(--ink-secondary)]">
                {config.hostCity}, {config.hostCountry}
              </span>
              <span className="text-[var(--ink-muted)]">·</span>
              <span className="font-tabular text-[var(--ink)]">{config.contestYear}</span>
            </div>

            <h1 className="sv-stagger-2 font-display text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight text-[var(--ink)] leading-[1.04] text-balance">
              {config.mainTitle}
            </h1>

            <p className="sv-stagger-3 text-sm sm:text-base text-[var(--ink-secondary)] max-w-2xl leading-relaxed font-medium">
              {config.slogan}
            </p>
          </div>

          <div className="sv-stagger-4 flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('countries')}
              className="min-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-4 h-4" />
              Країни-учасниці
            </button>
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              Результати
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contests', 'contests')}
              className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              Історія конкурсів
            </button>
            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Увійти
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenTheme}
                className="inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Palette className="w-4 h-4" />
                Дизайн сайту
              </button>
            )}
          </div>
        </div>

        {/* Event countdown card + News card inside transparent hero */}
        <div className="lg:col-span-5 sv-stagger-4 flex flex-col gap-3.5">
          <EventCountdownCard onOpenSettings={onOpenCountdownSettings} />
          <div className="flex-1 rounded-2xl border border-[var(--glass-outer-border)] bg-[var(--glass-bg-strong)] backdrop-blur-xl p-5 flex flex-col justify-between gap-4 shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                <Newspaper className="w-4 h-4 text-[var(--accent)]" />
                <span>Новини та оголошення</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('contests', 'news')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Усі новини</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {topNews.length === 0 ? (
              <div className="py-6 text-xs text-[var(--ink-muted)] leading-relaxed">
                Поки що немає публікацій. Адміністратори та куратори можуть додавати новини конкурсу.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] flex-1">
                {topNews.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onNavigate('contests', 'news')}
                    className="w-full text-left py-3 first:pt-1 last:pb-1 space-y-1 group cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors truncate inline-flex items-center gap-1.5">
                        {post.pinned && <Pin className="w-3 h-3 text-[var(--accent)] shrink-0" />}
                        <span className="truncate">{post.title}</span>
                      </span>
                      <span className="text-[11px] font-tabular text-[var(--ink-muted)] shrink-0">
                        {formatTimestamp(post.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                      {post.body}
                    </p>
                  </button>
                ))}
              </div>
            )}

            <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--ink-muted)] font-medium">
              <span>Журі: {config.juryOpen ? 'відкрито' : 'закрито'}</span>
              <span>Глядачі: {config.teleOpen ? 'відкрито' : 'закрито'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Hairline KPI Strip */}
      <ScrollReveal>
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('countries')}
            className="min-card sv-glass-hover px-5 py-4 text-left cursor-pointer group transition-all"
          >
            <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors">
              <span>Країн-учасниць</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
            <div className="mt-1 font-tabular text-2xl font-extrabold text-[var(--ink)]">
              {countries.length}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('contests', 'contests')}
            className="min-card sv-glass-hover px-5 py-4 text-left cursor-pointer group transition-all"
          >
            <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors">
              <span>Історія конкурсів</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
            <div className="mt-1 font-tabular text-2xl font-extrabold text-[var(--ink)]">
              {contests.length}
            </div>
          </button>
        </section>
      </ScrollReveal>

      {/* New Features Quick Launch Grid */}
      <ScrollReveal>
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Globe2 className="w-5 h-5 text-[var(--accent)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Мапа учасників
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Інтерактивна карта світу: клік по країні відкриває її заявку, історію та реакції.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('records')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Trophy className="w-5 h-5 text-[var(--gold)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Рекорди й статистика
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Лідери за перемогами, балами, участями, найвищими результатами й серіями.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('extras', undefined, 'duplicates')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Sparkles className="w-5 h-5 text-[var(--accent)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Інтерактив
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Дублікати, випадкова пісня, тест «вайб», прогноз Топ-3, мій Топ-5 і розклад.
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              isAdmin && onOpenTelegramAdmin ? onOpenTelegramAdmin() : onNavigate('telegram')
            }
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Radio className="w-5 h-5 text-[var(--accent)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              {isAdmin ? 'Прив’язка Telegram' : 'Telegram-канал'}
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              {isAdmin
                ? 'Синхронізація каналу кожні 60 с, /new Design та імпорт сезонів STARVISION 01–09.'
                : 'Свіжі дописи та пісні з офіційного Telegram-каналу (автооновлення кожні 60 с).'}
            </p>
          </button>
        </section>
      </ScrollReveal>
    </div>
  );
}
