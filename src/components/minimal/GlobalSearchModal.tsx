import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  ArrowRight,
  Crown,
  Globe,
  Globe2,
  Music2,
  Newspaper,
  Search,
  Sparkles,
  Table2,
  Trophy,
  User,
  Vote,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { normalizeIsoAlpha2 } from '../../lib/countryIsoMap';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { CountryFlag } from '../CountryFlag';
import type { ExtrasSubTab } from './InteractiveExtrasView';
import type { NavTab } from './OverviewView';

export type SearchCategory = 'all' | 'countries' | 'songs' | 'seasons' | 'news' | 'profiles';

interface SearchResultItem {
  id: string;
  category: Exclude<SearchCategory, 'all'>;
  title: string;
  subtitle: string;
  meta?: string;
  flagCode?: string;
  photoURL?: string;
  action: () => void;
}

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab, extrasSubTab?: ExtrasSubTab) => void;
  onOpenCountry: (countryCode: string) => void;
  onOpenArchive: (archiveId: string) => void;
  onOpenNewsPost: (postId: string) => void;
  onOpenProfile: (uid: string) => void;
}

const CATEGORY_TABS: Array<{ id: SearchCategory; label: string }> = [
  { id: 'all', label: 'Усе' },
  { id: 'countries', label: 'Країни' },
  { id: 'songs', label: 'Артисти й пісні' },
  { id: 'seasons', label: 'Сезони' },
  { id: 'news', label: 'Новини' },
  { id: 'profiles', label: 'Профілі' },
];

export function GlobalSearchModal({
  open,
  onClose,
  onNavigate,
  onOpenCountry,
  onOpenArchive,
  onOpenNewsPost,
  onOpenProfile,
}: GlobalSearchModalProps) {
  const {
    countries,
    archives,
    contestHistories,
    countryHistories,
    telegramPosts,
    directoryUsers,
  } = useFirebase();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open]);

  const allItems = useMemo<SearchResultItem[]>(() => {
    if (!open) return [];
    const list: SearchResultItem[] = [];
    const seenCountryCodes = new Set<string>();

    // 1. Current season countries & songs
    for (const c of countries) {
      const code = normalizeIsoAlpha2(c.code || c.id);
      if (code && code !== 'XX') seenCountryCodes.add(code);
      list.push({
        id: `cur_c_${c.id}`,
        category: 'countries',
        title: c.nameUk || c.nameEn || code,
        subtitle: [c.artist, c.songTitle].filter(Boolean).join(' — ') || 'Поточний сезон',
        meta: 'Цей сезон',
        flagCode: code,
        action: () => onOpenCountry(code),
      });
      if (c.artist || c.songTitle) {
        list.push({
          id: `cur_s_${c.id}`,
          category: 'songs',
          title: c.songTitle || c.artist,
          subtitle: `${c.artist || 'Виконавець'} · ${c.nameUk || code}`,
          meta: 'Цей сезон',
          flagCode: code,
          action: () => onOpenCountry(code),
        });
      }
    }

    // 2. Country history profiles
    for (const ch of countryHistories) {
      const resolved = resolveCountryEntry({ code: ch.code, nameUk: ch.nameUk, nameEn: ch.nameEn });
      const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(ch.code);
      if (!code || seenCountryCodes.has(code)) continue;
      seenCountryCodes.add(code);
      list.push({
        id: `hist_c_${code}`,
        category: 'countries',
        title: resolved.code !== 'XX' ? resolved.uk : ch.nameUk || code,
        subtitle: [ch.debutYear ? `Дебют: ${ch.debutYear}` : '', ch.broadcaster || ch.bestResultNote]
          .filter(Boolean)
          .join(' · ') || 'Історія країни',
        meta: 'Історія',
        flagCode: code,
        action: () => onOpenCountry(code),
      });
    }

    // 3. Archives (seasons) + archived standings (songs & countries)
    const historyByArchive = new Map<string, (typeof contestHistories)[number]>();
    for (const h of contestHistories) {
      if (h.archiveId) historyByArchive.set(h.archiveId, h);
    }

    for (const arch of archives) {
      const hist = historyByArchive.get(arch.id);
      const host = [hist?.hostCity || arch.hostCity, hist?.year || arch.contestYear]
        .filter(Boolean)
        .join(', ');
      const winnerCode = normalizeIsoAlpha2(arch.winnerCode || '');
      list.push({
        id: `arch_${arch.id}`,
        category: 'seasons',
        title: arch.title,
        subtitle: [
          arch.winnerNameUk ? `Переможець: ${arch.winnerNameUk}` : '',
          arch.winnerArtist,
          host,
        ]
          .filter(Boolean)
          .join(' · '),
        meta: arch.winnerTotalPoints > 0 ? `${arch.winnerTotalPoints} б.` : 'Архів',
        flagCode: winnerCode !== 'XX' ? winnerCode : undefined,
        action: () => onOpenArchive(arch.id),
      });

      for (const s of arch.standings || []) {
        const resolved = resolveCountryEntry({ code: s.code, nameUk: s.nameUk, nameEn: s.nameEn });
        const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(s.code);
        const nameUk = resolved.code !== 'XX' ? resolved.uk : s.nameUk || code;

        if (code && code !== 'XX' && !seenCountryCodes.has(code)) {
          seenCountryCodes.add(code);
          list.push({
            id: `arch_c_${code}`,
            category: 'countries',
            title: nameUk,
            subtitle: `Учасник архіву · напр. ${arch.title}`,
            meta: 'Історія',
            flagCode: code,
            action: () => onOpenCountry(code),
          });
        }

        if (s.artist || s.songTitle) {
          list.push({
            id: `arch_s_${arch.id}_${s.countryId}_${s.rank}`,
            category: 'songs',
            title: s.songTitle || s.artist,
            subtitle: `${s.artist || 'Виконавець'} · ${nameUk} · ${arch.title}`,
            meta: s.rank > 0 ? `#${s.rank}` : undefined,
            flagCode: code,
            action: () => onOpenArchive(arch.id),
          });
        }
      }
    }

    // 4. News / Telegram posts
    for (const post of telegramPosts) {
      const lines = (post.text || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) continue;
      const headline = lines[0].slice(0, 120);
      const body = lines.slice(1).join(' ').slice(0, 140);
      let dateLabel = '';
      try {
        const d = new Date(post.publishedAt);
        if (!Number.isNaN(d.getTime())) {
          dateLabel = d.toLocaleDateString('uk-UA', { day: '2-digit', month: 'short' });
        }
      } catch {
        dateLabel = '';
      }
      list.push({
        id: `news_${post.id}`,
        category: 'news',
        title: headline,
        subtitle: body || 'Публікація в каналі новин',
        meta: dateLabel,
        action: () => onOpenNewsPost(post.id),
      });
    }

    // 5. User profiles
    for (const u of directoryUsers) {
      const name = u.nickname || u.displayName || 'Користувач';
      const subParts = [
        u.displayName && u.displayName !== name ? u.displayName : '',
        u.telegramHandle ? `@${u.telegramHandle.replace(/^@/, '')}` : '',
        u.bio ? u.bio.slice(0, 60) : '',
      ].filter(Boolean);
      list.push({
        id: `prof_${u.uid}`,
        category: 'profiles',
        title: name,
        subtitle: subParts.join(' · ') || 'Профіль учасника',
        meta:
          u.role === 'admin'
            ? 'Адмін'
            : u.role === 'curator'
              ? 'Куратор'
              : u.role === 'jury'
                ? 'Журі'
                : 'Учасник',
        photoURL: u.photoURL || undefined,
        flagCode: u.favoriteCountryCode ? normalizeIsoAlpha2(u.favoriteCountryCode) : undefined,
        action: () => onOpenProfile(u.uid),
      });
    }

    return list;
  }, [
    open,
    countries,
    archives,
    contestHistories,
    countryHistories,
    telegramPosts,
    directoryUsers,
    onOpenCountry,
    onOpenArchive,
    onOpenNewsPost,
    onOpenProfile,
  ]);

  const results = useMemo<SearchResultItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const matched = allItems.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        (item.flagCode ? item.flagCode.toLowerCase() === q : false)
      );
    });
    return matched.slice(0, 40);
  }, [allItems, query, category]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, category]);

  const quickShortcuts: Array<{
    id: string;
    tab: NavTab;
    extrasSubTab?: ExtrasSubTab;
    label: string;
    desc: string;
    icon: typeof Crown;
  }> = [
    { id: 'hall', tab: 'hall', label: 'Зала слави', desc: 'Усі переможці сезонів', icon: Crown },
    { id: 'records', tab: 'records', label: 'Рекорди й статистика', desc: 'Рейтинг країн за весь час', icon: Trophy },
    { id: 'seasons', tab: 'seasons', label: 'Сезони й учасники', desc: 'Картки, графік і аналітика по сезонах', icon: Table2 },
    { id: 'archive', tab: 'archive', label: 'Конкурси й архів', desc: 'Таблиці минулих сезонів', icon: Archive },
    { id: 'results', tab: 'results', label: 'Таблиця результатів', desc: 'Поточні бали наживо', icon: Table2 },
    { id: 'map', tab: 'map', label: 'Мапа учасників', desc: 'Інтерактивна карта світу', icon: Globe2 },
    { id: 'voting', tab: 'voting', label: 'Голосування', desc: 'Журі та глядачі', icon: Vote },
    { id: 'extras', tab: 'extras', label: 'Інтерактив', desc: 'Прогнози, вікторини, афіші, сезони', icon: Sparkles },
  ];

  const handleSelectItem = (item: SearchResultItem) => {
    onClose();
    item.action();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (results.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIndex((prev) => (prev + 1) % results.length);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const chosen = results[activeIndex] || results[0];
          if (chosen) handleSelectItem(chosen);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const renderCategoryIcon = (cat: Exclude<SearchCategory, 'all'>) => {
    if (cat === 'countries') return <Globe className="w-4 h-4 text-[var(--accent)]" />;
    if (cat === 'songs') return <Music2 className="w-4 h-4 text-[var(--gold)]" />;
    if (cat === 'seasons') return <Trophy className="w-4 h-4 text-[var(--gold)]" />;
    if (cat === 'news') return <Newspaper className="w-4 h-4 text-[var(--accent)]" />;
    return <User className="w-4 h-4 text-[var(--accent)]" />;
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-sm flex items-start justify-center p-3 sm:p-6 pt-[8vh] sm:pt-[10vh]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Швидкий пошук"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sv-modal-card w-full max-w-2xl overflow-hidden flex flex-col max-h-[82vh]"
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[var(--border)]">
          <Search className="w-5 h-5 text-[var(--accent)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Пошук країн, артистів, пісень, сезонів, новин або профілів..."
            className="flex-1 min-w-0 bg-transparent text-sm sm:text-base font-medium text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
              aria-label="Очистити"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-btn-secondary px-2.5 py-1 text-[11px] font-bold shrink-0 cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto min-scroll px-4 py-2.5 border-b border-[var(--border)] bg-[var(--surface-muted)]/40">
          {CATEGORY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCategory(t.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                category === t.id
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Results / Quick Shortcuts */}
        <div className="flex-1 overflow-y-auto min-scroll p-3 space-y-1">
          {!query.trim() ? (
            <div className="space-y-2 p-1">
              <div className="px-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Швидкий перехід
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {quickShortcuts.map((sc) => {
                  const Icon = sc.icon;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onNavigate(sc.tab, sc.extrasSubTab);
                      }}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-transparent hover:border-[var(--border)] hover:bg-[var(--surface-muted)] text-left transition-colors cursor-pointer group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[var(--accent)]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--ink)] group-hover:text-[var(--accent)] truncate">
                          {sc.label}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] truncate">
                          {sc.desc}
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-[var(--ink-muted)] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <div className="text-sm font-bold text-[var(--ink)]">Нічого не знайдено</div>
              <div className="text-xs text-[var(--ink-muted)]">
                Спробуйте іншу назву країни, ім’я артиста, слово з новини або іншу вкладку.
              </div>
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelectItem(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--surface-hover)] border border-[var(--accent)]/40'
                      : 'border border-transparent hover:bg-[var(--surface-muted)]'
                  }`}
                >
                  {item.photoURL ? (
                    <img
                      src={item.photoURL}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-[var(--border)] shrink-0"
                    />
                  ) : item.flagCode && item.flagCode !== 'XX' ? (
                    <CountryFlag code={item.flagCode} size="sm" />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-[var(--surface-muted)] flex items-center justify-center shrink-0">
                      {renderCategoryIcon(item.category)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-[var(--ink)] truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)] truncate">
                      {item.subtitle}
                    </div>
                  </div>

                  {item.meta && (
                    <span className="text-[11px] font-tabular font-semibold text-[var(--ink-secondary)] bg-[var(--surface-muted)] border border-[var(--border)] px-2 py-0.5 rounded-lg whitespace-nowrap shrink-0">
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Minimal Footer */}
        <div className="px-4 py-2 border-t border-[var(--border)] bg-[var(--surface-muted)]/30 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
          <span>
            {query.trim()
              ? `Знайдено: ${results.length}`
              : 'Підказка: відкрийте будь-де через Ctrl+K'}
          </span>
          <span className="hidden sm:inline">↑↓ вибір · Enter відкрити · Esc закрити</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
