import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Globe,
  Palette,
  Radio,
  Trophy,
} from 'lucide-react';
import heroStageImg from '../../assets/images/modern_gala_stage_1798385862609.jpg';
import { useFirebase } from '../../lib/FirebaseContext';
import { computeFirestoreLeaderboard, formatTimestamp } from '../../lib/firestoreTypes';
import { useScrollReveal } from '../../lib/useScrollReveal';
import { CountryFlag } from '../CountryFlag';

export type NavTab =
  | 'home'
  | 'feed'
  | 'archive'
  | 'countries'
  | 'contests'
  | 'chats'
  | 'voting'
  | 'results'
  | 'complaints'
  | 'admin';

interface OverviewViewProps {
  onNavigate: (tab: NavTab) => void;
  onSignIn: () => void;
  onOpenTheme: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  upcoming: 'Скоро',
  registration: 'Реєстрація',
  active: 'Активний',
  finished: 'Завершено',
};

export function OverviewView({ onNavigate, onSignIn, onOpenTheme }: OverviewViewProps) {
  const {
    user,
    isAdmin,
    config,
    countries,
    contests,
    news,
    juryVotes,
    teleVotes,
    directoryUsers,
    telegramPosts,
    telegramStatus,
    telegramSecondsLeft,
  } = useFirebase();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const kpiReveal = useScrollReveal<HTMLElement>();
  const feedReveal = useScrollReveal<HTMLElement>();

  const { winner } = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const totalCurators = directoryUsers.filter((u) => u.role === 'curator').length;

  return (
    <div className="space-y-12 pb-16">
      {/* Modern International Music Contest Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#070B14] text-white shadow-2xl">
        {!heroImgFailed && (
          <img
            src={heroStageImg}
            alt="Головна сцена STAR VISION 09"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="sv-hero-zoom absolute inset-0 w-full h-full object-cover opacity-72"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(7, 11, 20, 0.92) 0%, rgba(7, 11, 20, 0.62) 52%, rgba(7, 11, 20, 0.84) 100%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-5">
            <div className="sv-stagger-1 text-xs font-semibold tracking-wide text-[var(--accent)] flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>Міжнародний музичний конкурс</span>
              <span className="text-white/40">·</span>
              <span className="text-white/80">
                {config.hostCity}, {config.hostCountry}
              </span>
              <span className="text-white/40">·</span>
              <span className="font-tabular text-white/90">{config.contestYear}</span>
            </div>

            <h1 className="sv-stagger-2 font-display text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight text-white leading-[1.04] text-balance">
              {config.mainTitle}
            </h1>

            <p className="sv-stagger-3 text-sm sm:text-base text-white/78 max-w-2xl leading-relaxed font-medium">
              {config.slogan}
            </p>

            <div className="sv-stagger-4 flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('feed')}
                className="min-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                Жива стрічка
              </button>
              <button
                type="button"
                onClick={() => onNavigate('countries')}
                className="inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold border border-white/25 bg-white/10 backdrop-blur-md text-white hover:bg-white/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                Країни-учасниці
              </button>
              <button
                type="button"
                onClick={() => onNavigate('results')}
                className="inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold border border-white/25 bg-white/10 backdrop-blur-md text-white hover:bg-white/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                Результати
              </button>
              {!user && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold border border-white/20 bg-black/30 backdrop-blur-md text-white/90 hover:text-white hover:bg-white/15 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Увійти
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenTheme}
                  className="inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white/85 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Palette className="w-4 h-4" />
                  Дизайн сайту
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 sv-stagger-4">
            <div className="sv-glass-hover rounded-2xl border border-white/20 bg-white/10 backdrop-blur-xl p-5 space-y-3.5 shadow-xl">
              <div className="flex items-center justify-between text-xs text-white/75 font-medium">
                <span>Поточний лідер</span>
                <span>{config.resultsPublic ? 'Онлайн' : 'Приховано'}</span>
              </div>
              {config.resultsPublic && winner ? (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CountryFlag code={winner.country.code} size="md" />
                    <div className="min-w-0">
                      <div className="font-display text-base font-bold text-white truncate">
                        {winner.country.nameUk}
                      </div>
                      <div className="text-xs text-white/70 truncate">
                        {winner.country.artist}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-tabular text-2xl font-extrabold text-[var(--accent)]">
                      {winner.totalPoints}
                    </div>
                    <div className="text-[11px] text-white/70">балів</div>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-white/75 leading-relaxed">
                  Очікуємо перших голосів від журі та глядачів.
                </p>
              )}
              <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/80 font-medium">
                <span>Журі: {config.juryOpen ? 'відкрито' : 'закрито'}</span>
                <span>Глядачі: {config.teleOpen ? 'відкрито' : 'закрито'}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hairline KPI Strip */}
      <section
        ref={kpiReveal.ref}
        className={`grid grid-cols-2 lg:grid-cols-4 gap-4 ${kpiReveal.className}`}
      >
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
        <div className="min-card sv-glass-hover px-5 py-4">
          <div className="text-xs text-[var(--ink-muted)]">Бюлетенів журі</div>
          <div className="mt-1 font-tabular text-2xl font-extrabold text-[var(--ink)]">
            {juryVotes.length}
            <span className="text-sm font-normal text-[var(--ink-muted)]">
              {' '}
              / {countries.length}
            </span>
          </div>
        </div>
        <div className="min-card sv-glass-hover px-5 py-4">
          <div className="text-xs text-[var(--ink-muted)]">Нових конкурсів</div>
          <div className="mt-1 font-tabular text-2xl font-extrabold text-[var(--ink)]">
            {contests.length}
          </div>
        </div>
        <div className="min-card sv-glass-hover px-5 py-4">
          <div className="text-xs text-[var(--ink-muted)]">Кураторів у базі</div>
          <div className="mt-1 font-tabular text-2xl font-extrabold text-[var(--ink)]">
            {user ? totalCurators : '—'}
          </div>
        </div>
      </section>

      {/* Real-Time Telegram Live Feed Preview */}
      <section ref={feedReveal.ref} className={`space-y-4 ${feedReveal.className}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <h2 className="font-display text-lg font-bold text-[var(--ink)] flex items-center gap-2.5">
            <span className="sv-live-pulse" aria-hidden="true" />
            <Radio className="w-4 h-4 text-[var(--accent)]" />
            Жива стрічка Telegram
          </h2>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-[var(--ink-muted)] font-tabular hidden sm:inline">
              Оновлення через {telegramSecondsLeft} с
            </span>
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Відкрити стрічку →
            </button>
          </div>
        </div>

        {telegramPosts.length === 0 ? (
          <div className="min-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
            <span>
              {telegramStatus.configured
                ? 'Очікуємо перших дописів із підключеного каналу Telegram.'
                : 'Канал Telegram ще не підключено — стрічка показує лише реальні публікації після налаштування серверних змінних.'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('feed')}
              className="min-btn-secondary px-3.5 py-2 text-xs shrink-0 cursor-pointer"
            >
              Налаштування стрічки
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {telegramPosts.slice(0, 3).map((post) => {
              const firstPhoto = post.media.find((m) => m.type === 'photo');
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => onNavigate('feed')}
                  className="min-card sv-glass-hover overflow-hidden text-left cursor-pointer flex flex-col"
                >
                  {firstPhoto && (
                    <img
                      src={firstPhoto.proxyUrl}
                      alt=""
                      loading="lazy"
                      className="w-full h-36 object-cover border-b border-[var(--border)]"
                    />
                  )}
                  <div className="p-4 space-y-2 flex-1">
                    <div className="text-[11px] font-tabular text-[var(--ink-muted)]">
                      {new Date(post.publishedAt).toLocaleString('uk-UA', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <p className="text-xs sm:text-sm text-[var(--ink)] line-clamp-3 leading-relaxed">
                      {post.text || 'Медіапублікація з каналу'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Contests & News split preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="font-display text-lg font-bold text-[var(--ink)] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[var(--accent)]" />
              Нові конкурси
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('contests')}
              className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
            >
              Усі →
            </button>
          </div>
          {contests.length === 0 ? (
            <div className="min-card p-6 text-sm text-[var(--ink-muted)]">
              Нових сезонів ще не додано. Адміністратор може створити їх у розділі «Конкурси та новини».
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] min-card overflow-hidden">
              {contests.slice(0, 4).map((item) => (
                <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-semibold text-[var(--ink)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-x-2">
                      <span>
                        {item.hostCity}, {item.hostCountry}
                      </span>
                      <span>·</span>
                      <span className="font-tabular">{item.year}</span>
                      {item.deadline && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-tabular">
                            <Calendar className="w-3 h-3" /> {item.deadline}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-[var(--ink-secondary)] shrink-0">
                    {STATUS_LABEL[item.status] || item.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h2 className="font-display text-lg font-bold text-[var(--ink)]">
              Новини та оголошення
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('contests')}
              className="text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
            >
              Читати →
            </button>
          </div>
          {news.length === 0 ? (
            <div className="min-card p-6 text-sm text-[var(--ink-muted)]">
              Поки що немає публікацій. Адміністратори та куратори можуть додавати новини конкурсу.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] min-card overflow-hidden">
              {news.slice(0, 4).map((post) => (
                <div key={post.id} className="p-4 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[var(--ink)] truncate">
                      {post.pinned ? '📌 ' : ''}
                      {post.title}
                    </div>
                    <span className="text-[11px] font-tabular text-[var(--ink-muted)] shrink-0">
                      {formatTimestamp(post.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                    {post.body}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
