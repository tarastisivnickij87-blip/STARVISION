import { useMemo, useState } from 'react';
import { Archive, ArrowRight, BarChart3, Crown, Globe, Globe2, Newspaper, Palette, Plus, Radio, RefreshCw, Sparkles, Table2, Trophy, Users, Vote } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { computeSeasonFacts, getFreshnessBadge } from '../../lib/contestAwards';
import { useI18n } from '../../lib/i18n';
import type { TelegramPost } from '../../lib/telegramClient';
import { ScrollReveal } from '../ScrollReveal';
import { EventCountdownCard } from './EventCountdownCard';
import type { ExtrasSubTab } from './InteractiveExtrasView';

export type NavTab =
  | 'home'
  | 'map'
  | 'archive'
  | 'countries'
  | 'profiles'
  | 'records'
  | 'seasons'
  | 'hall'
  | 'extras'
  | 'telegram'
  | 'voting'
  | 'results'
  | 'admin';

interface OverviewViewProps {
  onNavigate: (tab: NavTab, extrasSubTab?: ExtrasSubTab) => void;
  onOpenNewsPost?: (postId: string) => void;
  onOpenCountryHistory?: () => void;
  onSignIn: () => void;
  onOpenTheme: () => void;
  onOpenTelegramAdmin?: () => void;
  onOpenCountdownSettings?: () => void;
  onOpenFactsAdmin?: () => void;
}

function formatTelegramPostDate(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('uk-UA', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function getTelegramPreview(post: TelegramPost): { headline: string; body: string } {
  const lines = (post.text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 0) {
    return {
      headline: lines[0],
      body: lines.slice(1).join(' '),
    };
  }

  const photos = post.media.filter((m) => m.type === 'photo').length;
  const videos = post.media.filter((m) => m.type === 'video' || m.type === 'animation').length;
  const audios = post.media.filter((m) => m.type === 'audio').length;
  const docs = post.media.filter((m) => m.type === 'document').length;
  const parts: string[] = [];
  if (photos) parts.push(photos > 1 ? `Фото (${photos})` : 'Фото');
  if (videos) parts.push(videos > 1 ? `Відео (${videos})` : 'Відео');
  if (audios) parts.push(audios > 1 ? `Аудіо (${audios})` : 'Аудіо');
  if (docs) parts.push(docs > 1 ? `Файли (${docs})` : 'Файл');

  return {
    headline: parts.length > 0 ? parts.join(' · ') : 'Допис у Telegram',
    body: post.links[0]?.label || post.links[0]?.url || '',
  };
}

export function OverviewView({
  onNavigate,
  onOpenNewsPost,
  onOpenCountryHistory,
  onSignIn,
  onOpenTheme,
  onOpenTelegramAdmin,
  onOpenCountdownSettings,
  onOpenFactsAdmin,
}: OverviewViewProps) {
  const {
    user,
    isAdmin,
    config,
    countries,
    telegramPosts,
    archives,
    contestFacts,
    juryVotes,
    teleVotes,
    juryStatuses,
    predictions,
  } = useFirebase();
  const { t } = useI18n();

  const topNews = useMemo(() => telegramPosts.slice(0, 20), [telegramPosts]);

  const seasonFacts = useMemo(() => {
    const jurySubmittedCount = countries.filter(
      (c) => juryStatuses[c.id]?.submitted || juryVotes.some((v) => v.fromCountryId === c.id && v.locked)
    ).length;
    return computeSeasonFacts({
      countries,
      archives,
      juryVotes,
      teleVotes,
      jurySubmittedCount,
      hostCity: config.hostCity,
      hostCountry: config.hostCountry,
      predictionsCount: predictions.length,
      customFacts: contestFacts.filter((f) => f.public),
    });
  }, [countries, archives, contestFacts, juryVotes, teleVotes, juryStatuses, config.hostCity, config.hostCountry, predictions.length]);

  const [factIdx, setFactIdx] = useState(0);
  const currentFact = seasonFacts[factIdx % Math.max(1, seasonFacts.length)];

  return (
    <div className="space-y-10 pb-16">
      {/* Event Countdown directly ABOVE the main Hero column + News column beside it */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col gap-4">
          <EventCountdownCard onOpenSettings={onOpenCountdownSettings} />

          <div className="min-card flex-1 rounded-3xl p-6 sm:p-10 lg:p-12 flex flex-col justify-between space-y-6">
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
                onClick={() => onNavigate('archive')}
                className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Конкурси і результати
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
        </div>

        <div className="lg:col-span-5 flex flex-col">
          <div className="min-card sv-card-enter flex-1 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                <Newspaper className="w-4 h-4 text-[var(--accent)]" />
                <span>Новини та оголошення</span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('telegram')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Усі новини</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {topNews.length === 0 ? (
              <div className="py-6 text-xs text-[var(--ink-muted)] leading-relaxed">
                Поки що немає публікацій у Telegram. Щойно з’являться нові дописи в каналі, вони автоматично відобразяться тут.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)] flex-1 lg:max-h-[820px] lg:overflow-y-auto lg:min-scroll lg:pr-1">
                {topNews.map((post) => {
                  const fresh = getFreshnessBadge(post.publishedAt, post.editedAt || post.publishedAt);
                  const preview = getTelegramPreview(post);
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() =>
                        onOpenNewsPost ? onOpenNewsPost(post.id) : onNavigate('telegram')
                      }
                      className="w-full text-left py-3.5 sm:py-4 px-2.5 -mx-2.5 rounded-xl hover:bg-[var(--surface-muted)] transition-colors space-y-1.5 group cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-[15px] sm:text-base font-bold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors leading-snug line-clamp-2 flex-1 min-w-0">
                          {preview.headline}
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0 pt-0.5">
                          <span className="text-[11px] sm:text-xs font-tabular text-[var(--ink-muted)] whitespace-nowrap">
                            {formatTelegramPostDate(post.publishedAt)}
                          </span>
                          {fresh && (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent)] whitespace-nowrap">
                              {fresh === 'new' ? t('badge.new') : t('badge.updated')}
                            </span>
                          )}
                        </div>
                      </div>
                      {preview.body && (
                        <p className="text-[13px] sm:text-sm text-[var(--ink-secondary)] line-clamp-3 leading-relaxed">
                          {preview.body}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between text-xs text-[var(--ink-muted)] font-medium">
              <span>Журі: {config.juryOpen ? 'відкрито' : 'закрито'}</span>
              <span>Глядачі: {config.teleOpen ? 'відкрито' : 'закрито'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Hairline KPI Strip + Random Season Fact Widget */}
      <ScrollReveal>
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
            onClick={() => onNavigate('archive')}
            className="min-card sv-glass-hover px-5 py-4 text-left cursor-pointer group transition-all"
          >
            <div className="flex items-center justify-between text-xs text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-colors">
              <span>Конкурси</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
            <div className="mt-1 font-tabular text-2xl font-extrabold text-[var(--ink)]">
              {archives.length}
            </div>
          </button>

          {currentFact && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => setFactIdx((i) => i + 1)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setFactIdx((i) => i + 1);
                }
              }}
              className="sm:col-span-2 min-card sv-glass-hover px-5 py-4 text-left cursor-pointer group transition-all flex items-center justify-between gap-4"
              title={t('fact.next')}
            >
              <div className="min-w-0 space-y-0.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>{t('fact.title')}</span>
                </div>
                <div className="text-sm font-semibold text-[var(--ink)] leading-snug">
                  {currentFact.label}:{' '}
                  <span className="font-tabular font-extrabold text-[var(--accent)]">
                    {currentFact.value}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-muted)] leading-snug line-clamp-2">
                  {currentFact.detail}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                {isAdmin && onOpenFactsAdmin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenFactsAdmin();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[11px] font-semibold text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Додати факт</span>
                  </button>
                )}
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)] group-hover:text-[var(--accent)] whitespace-nowrap">
                  <RefreshCw className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-90" />
                  {t('fact.next')}
                </span>
              </div>
            </div>
          )}
        </section>
      </ScrollReveal>

      {/* New Features Quick Launch Grid */}
      <ScrollReveal>
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
            onClick={() => onNavigate('results')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Table2 className="w-5 h-5 text-[var(--accent)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Таблиця
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Турнірна таблиця результатів у реальному часі, оцінки журі, телеголоси та матриця балів.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('hall')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Crown className="w-5 h-5 text-[var(--gold)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Зала слави
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Усі переможці сезонів: країни, артисти, пісні, міста проведення, бали та порівняння.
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
            onClick={() => onNavigate('profiles')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Users className="w-5 h-5 text-[var(--accent)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Профілі
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Куратори країн, журі й учасники: улюблені країни, контакти та ролі в конкурсі.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('voting')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Vote className="w-5 h-5 text-[var(--accent)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Голосування
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Бали журі та телеголосування глядачів за етапами поточного сезону.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('extras')}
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
              Турнір прогнозів, тексти «Мій вайб», вікторини, генератор афіш 9:16 та розклад.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('seasons')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <BarChart3 className="w-5 h-5 text-[var(--gold)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Сезони й учасники
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Кількість учасників від першого до останнього сезону, динаміка по роках і аналітика.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('archive')}
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Archive className="w-5 h-5 text-[var(--accent)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Конкурси за всю історію
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Усі минулі сезони: повні таблиці, переможці, міста проведення, пісні та оформлення.
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              onOpenCountryHistory ? onOpenCountryHistory() : onNavigate('countries')
            }
            className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <Globe className="w-5 h-5 text-[var(--gold)]" />
              <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
            </div>
            <div className="font-display text-base font-extrabold text-[var(--ink)]">
              Країни за всю історію
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Результати всіх сезонів: перемоги, подіуми (топ-3/5/10), середні місця, бали та профілі країн.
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
              {isAdmin ? 'Налаштування Новин' : 'Новини'}
            </div>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              {isAdmin
                ? 'Синхронізація каналу кожні 60 с, /new Design та імпорт сезонів STARVISION 01–09.'
                : 'Свіжі дописи, медіа та пісні в реальному часі з офіційного каналу (оновлення щохвилини).'}
            </p>
          </button>
        </section>
      </ScrollReveal>
    </div>
  );
}
