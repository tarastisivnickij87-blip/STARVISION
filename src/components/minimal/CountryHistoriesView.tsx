import { FormEvent, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Globe,
  Medal,
  Pencil,
  Plus,
  Search,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { saveCountryHistory } from '../../lib/firestoreService';
import { computeFirestoreLeaderboard } from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { ReactionWall } from './ReactionWall';

interface CountryHistoriesViewProps {
  onOpenArchive: (archiveId: string) => void;
  onSignIn?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface CountryEntryHistory {
  archiveId: string;
  archiveTitle: string;
  year: string;
  rank: number;
  artist: string;
  songTitle: string;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
}

interface AggregatedCountry {
  key: string;
  countryId: string;
  code: string;
  nameUk: string;
  nameEn: string;
  debutYear: string;
  broadcaster: string;
  profileNotes: string;
  milestones: string;
  bestResultNote: string;
  isCurrent: boolean;
  currentArtist?: string;
  currentSong?: string;
  currentPoints?: number;
  currentRank?: number;
  appearances: number;
  wins: number;
  podiums: number;
  bestRank: number | null;
  totalPoints: number;
  entries: CountryEntryHistory[];
}

type SortKey = 'name' | 'points' | 'wins' | 'appearances';
type FilterMode = 'all' | 'current' | 'winners' | 'profiled';

export function CountryHistoriesView({ onOpenArchive, onSignIn, notify }: CountryHistoriesViewProps) {
  const {
    isAdmin,
    config,
    countries,
    archives,
    countryHistories,
    juryVotes,
    teleVotes,
    directoryUsers,
  } = useFirebase();

  const [viewTab, setViewTab] = useState<'participants' | 'history'>('participants');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('points');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    countryId: string;
    code: string;
    nameUk: string;
    nameEn: string;
    debutYear: string;
    broadcaster: string;
    profileNotes: string;
    milestones: string;
    bestResultNote: string;
    public: boolean;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const liveStanding = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const curatorsMap = useMemo(() => {
    const map = new Map<string, string>();
    directoryUsers.forEach((u) => map.set(u.uid, u.displayName));
    return map;
  }, [directoryUsers]);

  const submittedJuryIds = useMemo(
    () => new Set(juryVotes.map((v) => v.fromCountryId)),
    [juryVotes]
  );

  const filteredCurrentCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameUk.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q) ||
        c.songTitle.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countries, search]);

  const aggregated = useMemo<AggregatedCountry[]>(() => {
    const map = new Map<string, AggregatedCountry>();

    const ensure = (codeRaw: string, countryId: string, nameUk: string, nameEn: string) => {
      const code = codeRaw.toUpperCase();
      let item = map.get(code);
      if (!item) {
        item = {
          key: code,
          countryId: countryId || code.toLowerCase(),
          code,
          nameUk: nameUk || code,
          nameEn: nameEn || nameUk || code,
          debutYear: '',
          broadcaster: '',
          profileNotes: '',
          milestones: '',
          bestResultNote: '',
          isCurrent: false,
          appearances: 0,
          wins: 0,
          podiums: 0,
          bestRank: null,
          totalPoints: 0,
          entries: [],
        };
        map.set(code, item);
      }
      return item;
    };

    // 1. Seed current active countries
    for (const c of countries) {
      const item = ensure(c.code, c.id, c.nameUk, c.nameEn);
      const row = liveStanding.leaderboard.find((r) => r.country.id === c.id);
      item.isCurrent = true;
      item.currentArtist = c.artist;
      item.currentSong = c.songTitle;
      item.currentPoints = config.resultsPublic ? row?.totalPoints ?? 0 : undefined;
      item.currentRank = config.resultsPublic ? row?.rank : undefined;
    }

    // 2. Fold every archived edition's real results
    for (const arch of archives) {
      for (const s of arch.standings) {
        const item = ensure(s.code, s.countryId, s.nameUk, s.nameEn);
        item.appearances += 1;
        item.totalPoints += s.totalPoints;
        if (s.rank === 1) item.wins += 1;
        if (s.rank <= 3) item.podiums += 1;
        if (item.bestRank === null || s.rank < item.bestRank) item.bestRank = s.rank;
        item.entries.push({
          archiveId: arch.id,
          archiveTitle: arch.title,
          year: arch.contestYear,
          rank: s.rank,
          artist: s.artist,
          songTitle: s.songTitle,
          juryPoints: s.juryPoints,
          telePoints: s.telePoints,
          totalPoints: s.totalPoints,
        });
      }
    }

    // 3. Overlay persistent Firestore countryHistories profiles
    for (const prof of countryHistories) {
      const item = ensure(prof.code, prof.countryId, prof.nameUk, prof.nameEn);
      item.countryId = prof.countryId;
      item.nameUk = prof.nameUk || item.nameUk;
      item.nameEn = prof.nameEn || item.nameEn;
      item.debutYear = prof.debutYear;
      item.broadcaster = prof.broadcaster;
      item.profileNotes = prof.profileNotes;
      item.milestones = prof.milestones;
      item.bestResultNote = prof.bestResultNote;
    }

    // Sort internal entries by year descending
    for (const item of map.values()) {
      item.entries.sort((a, b) => b.year.localeCompare(a.year));
    }

    return Array.from(map.values());
  }, [countries, archives, countryHistories, liveStanding.leaderboard, config.resultsPublic]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = aggregated.filter((c) => {
      if (filterMode === 'current' && !c.isCurrent) return false;
      if (filterMode === 'winners' && c.wins === 0) return false;
      if (filterMode === 'profiled' && !c.profileNotes && !c.milestones && !c.debutYear) {
        return false;
      }
      if (!q) return true;
      return (
        c.nameUk.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.broadcaster.toLowerCase().includes(q) ||
        (c.currentArtist || '').toLowerCase().includes(q) ||
        c.entries.some(
          (e) =>
            e.artist.toLowerCase().includes(q) ||
            e.songTitle.toLowerCase().includes(q) ||
            e.year.includes(q)
        )
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'wins') {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.totalPoints - a.totalPoints;
      }
      if (sortBy === 'appearances') {
        if (b.appearances !== a.appearances) return b.appearances - a.appearances;
        return a.nameUk.localeCompare(b.nameUk, 'uk');
      }
      if (sortBy === 'points') {
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        return a.nameUk.localeCompare(b.nameUk, 'uk');
      }
      return a.nameUk.localeCompare(b.nameUk, 'uk');
    });
  }, [aggregated, search, filterMode, sortBy]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.code.trim() || !editing.nameUk.trim()) {
      notify('validation', 'Перевірте поля', 'Вкажіть код та назву країни.');
      return;
    }
    setSaving(true);
    try {
      await saveCountryHistory(editing);
      notify('success', 'Профіль збережено', `Історію країни «${editing.nameUk}» оновлено.`);
      setEditing(null);
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[var(--accent)] flex items-center gap-2">
            <Globe className="w-3.5 h-3.5" />
            <span>Окрема вкладка учасників та історії</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
            {viewTab === 'participants' ? 'Країни-учасниці' : 'Історія країн'}
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] max-w-2xl">
            {viewTab === 'participants'
              ? `Учасники сезону ${config.contestName} (${config.contestYear}), пісні, закріплені куратори та статус голосування.`
              : 'Усі виступи, результати, перемоги, подіуми, дебюти та профілі кожної країни-учасниці — напряму пов’язані з архівом конкурсу.'}
          </p>
        </div>

        {isAdmin && viewTab === 'history' && (
          <button
            type="button"
            onClick={() =>
              setEditing({
                countryId: '',
                code: '',
                nameUk: '',
                nameEn: '',
                debutYear: '',
                broadcaster: '',
                profileNotes: '',
                milestones: '',
                bestResultNote: '',
                public: true,
              })
            }
            className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Додати профіль країни</span>
          </button>
        )}
      </div>

      {/* Sub-tab switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewTab('participants')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer transition-all ${
              viewTab === 'participants' ? 'min-btn-primary' : 'min-btn-secondary'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Учасники сезону ({countries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('history')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer transition-all ${
              viewTab === 'history' ? 'min-btn-primary' : 'min-btn-secondary'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Історія та минулі сезони ({aggregated.length})</span>
          </button>
        </div>

        {viewTab === 'participants' && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук країни або артиста..."
              className="min-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
        )}
      </div>

      {viewTab === 'participants' ? (
        <div className="min-card overflow-hidden">
          {filteredCurrentCountries.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--ink-muted)]">
              {countries.length === 0
                ? 'Список країн поки порожній. Підключіть Telegram або додайте країни у панелі адміністратора.'
                : 'За вашим запитом нічого не знайдено.'}
            </div>
          ) : (
            <div className="overflow-x-auto min-scroll">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--ink-muted)]">
                    <th className="py-3 px-4 w-12">№</th>
                    <th className="py-3 px-4">Країна</th>
                    <th className="py-3 px-4">Артист · Пісня</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Реакції</th>
                    <th className="py-3 px-4 hidden md:table-cell">Куратор</th>
                    <th className="py-3 px-4 text-right">Журі</th>
                    {config.resultsPublic && <th className="py-3 px-4 text-right">Бали</th>}
                    <th className="py-3 px-4 text-right w-24">Історія</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredCurrentCountries.map((c) => {
                    const row = liveStanding.leaderboard.find((r) => r.country.id === c.id);
                    const curatorName = c.curatorUid ? curatorsMap.get(c.curatorUid) : undefined;
                    const voted = submittedJuryIds.has(c.id);
                    return (
                      <tr key={c.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                        <td className="py-3 px-4 font-tabular text-xs text-[var(--ink-muted)]">
                          {String(c.runningOrder).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 font-semibold text-[var(--ink)]">
                            <CountryFlag code={c.code} size="sm" />
                            <span>{c.nameUk}</span>
                            <span className="text-xs font-normal text-[var(--ink-muted)] font-tabular">
                              {c.code}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[var(--ink-secondary)]">
                          <span className="font-semibold text-[var(--ink)]">{c.artist}</span>
                          <span className="text-[var(--ink-muted)]"> · </span>
                          <span>«{c.songTitle}»</span>
                        </td>
                        <td className="py-3 px-4 hidden lg:table-cell">
                          <ReactionWall
                            entryKey={`cur_${c.id}`}
                            compact
                            onSignIn={onSignIn}
                            notify={notify}
                          />
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell text-xs text-[var(--ink-muted)]">
                          {curatorName || '—'}
                        </td>
                        <td className="py-3 px-4 text-right text-xs">
                          <span
                            className={
                              voted
                                ? 'text-[var(--ok)] font-semibold'
                                : 'text-[var(--ink-muted)]'
                            }
                          >
                            {voted ? 'Подано' : 'Очікується'}
                          </span>
                        </td>
                        {config.resultsPublic && (
                          <td className="py-3 px-4 text-right font-tabular font-bold text-[var(--ink)]">
                            {row?.totalPoints ?? 0}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setExpandedKey(c.code.toUpperCase());
                              setViewTab('history');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            <span>Відкрити</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>
      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: `Усі (${aggregated.length})` },
              { id: 'current', label: 'Поточний сезон' },
              { id: 'winners', label: 'Переможці' },
              { id: 'profiled', label: 'З історією' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`px-3.5 py-2 text-xs rounded-xl cursor-pointer ${
                filterMode === f.id ? 'min-btn-primary' : 'min-btn-secondary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="min-input px-3 py-2 text-xs"
          >
            <option value="points">Сортувати: за балами в архіві</option>
            <option value="wins">Сортувати: за перемогами</option>
            <option value="appearances">Сортувати: за кількістю участей</option>
            <option value="name">Сортувати: за назвою (А–Я)</option>
          </select>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук країни або артиста..."
              className="min-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Country Grid */}
      {filtered.length === 0 ? (
        <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
          Країн за вибраними критеріями не знайдено.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c, idx) => {
            const expanded = expandedKey === c.key;
            return (
              <ScrollReveal key={c.key} delayMs={Math.min((idx % 4) * 45, 160)}>
                <article className="min-card sv-glass-hover overflow-hidden flex flex-col h-full">
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CountryFlag code={c.code} size="md" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--ink)] truncate">
                            {c.nameUk}
                          </h2>
                          <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                            {c.code}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] truncate">
                          {c.debutYear ? `Дебют: ${c.debutYear}` : c.isCurrent ? 'Учасник поточного сезону' : 'Учасник архіву'}
                          {c.broadcaster ? ` · ${c.broadcaster}` : ''}
                        </div>
                      </div>
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            countryId: c.countryId,
                            code: c.code,
                            nameUk: c.nameUk,
                            nameEn: c.nameEn,
                            debutYear: c.debutYear,
                            broadcaster: c.broadcaster,
                            profileNotes: c.profileNotes,
                            milestones: c.milestones,
                            bestResultNote: c.bestResultNote,
                            public: true,
                          })
                        }
                        className="p-2 rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
                        title="Редагувати профіль"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Clean numeric stats strip */}
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[var(--border)] text-center">
                    <div>
                      <div className="font-tabular text-lg font-extrabold text-[var(--ink)]">
                        {c.appearances}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">Участей</div>
                    </div>
                    <div>
                      <div className="font-tabular text-lg font-extrabold text-[var(--accent)]">
                        {c.wins}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">Перемог</div>
                    </div>
                    <div>
                      <div className="font-tabular text-lg font-extrabold text-[var(--ink)]">
                        {c.bestRank ?? '—'}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">Найкраще</div>
                    </div>
                    <div>
                      <div className="font-tabular text-lg font-extrabold text-[var(--ink)]">
                        {c.totalPoints}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">Балів</div>
                    </div>
                  </div>

                  {c.isCurrent && c.currentArtist && (
                    <div className="text-xs text-[var(--ink-secondary)] flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] px-3.5 py-2">
                      <span className="truncate">
                        <strong className="text-[var(--ink)]">{config.contestYear}:</strong>{' '}
                        {c.currentArtist} — «{c.currentSong}»
                      </span>
                      {c.currentPoints !== undefined && (
                        <span className="font-tabular font-bold text-[var(--accent)] shrink-0">
                          {c.currentPoints} б.
                        </span>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedKey(expanded ? null : c.key)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink)] pt-1 cursor-pointer"
                  >
                    <span>
                      {expanded ? 'Сховати історію виступів' : `Детальна історія (${c.entries.length})`}
                    </span>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {expanded && (
                  <div className="border-t border-[var(--border)] bg-[var(--surface-muted)] p-5 space-y-4">
                    {(c.profileNotes || c.milestones || c.bestResultNote) && (
                      <div className="space-y-2.5 text-xs">
                        {c.bestResultNote && (
                          <div className="flex items-center gap-2 text-[var(--ink)] font-semibold">
                            <Trophy className="w-3.5 h-3.5 text-[var(--gold)] shrink-0" />
                            <span>{c.bestResultNote}</span>
                          </div>
                        )}
                        {c.profileNotes && (
                          <p className="text-[var(--ink-secondary)] leading-relaxed whitespace-pre-wrap">
                            {c.profileNotes}
                          </p>
                        )}
                        {c.milestones && (
                          <div className="rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] p-3 space-y-1">
                            <div className="font-bold text-[var(--ink)] flex items-center gap-1.5">
                              <Medal className="w-3.5 h-3.5 text-[var(--accent)]" />
                              Ключові віхи
                            </div>
                            <p className="text-[var(--ink-secondary)] whitespace-pre-wrap">
                              {c.milestones}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {c.entries.length > 0 ? (
                      <div className="space-y-2">
                        <div className="text-xs font-bold text-[var(--ink)]">Виступи в архіві</div>
                        <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] overflow-hidden">
                          {c.entries.map((e, idx) => (
                            <div
                              key={`${c.key}_${e.archiveId}_${e.rank}_${idx}`}
                              className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-[var(--ink)] truncate">
                                  <span className="font-tabular text-[var(--accent)] mr-1.5">
                                    {e.year}
                                  </span>
                                  {e.artist} — «{e.songTitle}»
                                </div>
                                <div className="text-[var(--ink-muted)] font-tabular">
                                  #{e.rank} місце · Журі {e.juryPoints} · Глядачі {e.telePoints} ·{' '}
                                  <strong className="text-[var(--ink)]">{e.totalPoints} б.</strong>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => onOpenArchive(e.archiveId)}
                                className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline shrink-0 cursor-pointer"
                              >
                                <span>Архів</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--ink-muted)]">
                        Для цієї країни ще немає збережених архівних виступів.
                      </p>
                    )}
                  </div>
                )}
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Admin Country Profile Modal */}
      {editing &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setEditing(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSave}
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-xl max-h-[90vh] overflow-y-auto min-scroll p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                Профіль та історія країни
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Код (ISO) *</span>
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                  className="min-input w-full px-3 py-2 text-sm uppercase"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-[var(--ink-secondary)]">Назва (УКР) *</span>
                <input
                  type="text"
                  required
                  value={editing.nameUk}
                  onChange={(e) => setEditing({ ...editing, nameUk: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Рік дебюту</span>
                <input
                  type="text"
                  value={editing.debutYear}
                  onChange={(e) => setEditing({ ...editing, debutYear: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Мовник / делегація</span>
                <input
                  type="text"
                  value={editing.broadcaster}
                  onChange={(e) => setEditing({ ...editing, broadcaster: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">
                Найкращий результат (примітка)
              </span>
              <input
                type="text"
                value={editing.bestResultNote}
                onChange={(e) => setEditing({ ...editing, bestResultNote: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Профіль країни</span>
              <textarea
                rows={3}
                value={editing.profileNotes}
                onChange={(e) => setEditing({ ...editing, profileNotes: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Ключові віхи</span>
              <textarea
                rows={3}
                value={editing.milestones}
                onChange={(e) => setEditing({ ...editing, milestones: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-btn-primary px-5 py-2 text-xs cursor-pointer"
              >
                {saving ? 'Збереження...' : 'Зберегти'}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  );
}
