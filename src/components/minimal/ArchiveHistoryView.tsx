import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Archive,
  Award,
  ChevronDown,
  ChevronUp,
  ListOrdered,
  MapPin,
  Palette,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Wrench,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  deleteArchive,
  deleteContestHistory,
  repairAllArchivesAndCountries,
  saveContestHistory,
} from '../../lib/firestoreService';
import { ArchiveSeasonEditorModal } from './ArchiveSeasonEditorModal';
import {
  computeFirestoreLeaderboard,
  ContestHistoryRecord,
  FirestoreArchive,
  formatTimestamp,
} from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';

interface ArchiveHistoryViewProps {
  initialArchiveId?: string | null;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface UnifiedEdition {
  key: string;
  archive?: FirestoreArchive;
  history?: ContestHistoryRecord;
  year: string;
  title: string;
  edition: string;
  slogan: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  stages: string;
  brandingNotes: string;
  trophyTitle: string;
  keyMoments: string;
  participantsSummary: string;
}

const EMPTY_FORM = {
  id: '',
  archiveId: '',
  contestName: '',
  edition: '',
  year: '',
  slogan: '',
  hostCity: '',
  hostCountry: '',
  hostCountryCode: '',
  stages: '',
  brandingNotes: '',
  trophyTitle: '',
  keyMoments: '',
  participantsSummary: '',
  public: true,
};

export function ArchiveHistoryView({ initialArchiveId, notify }: ArchiveHistoryViewProps) {
  const {
    isAdmin,
    config,
    countries,
    juryVotes,
    teleVotes,
    archives,
    contestHistories,
    countryHistories,
  } = useFirebase();

  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('all');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [repairing, setRepairing] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingArchive, setEditingArchive] = useState<FirestoreArchive | null>(null);
  const [creatingArchiveMeta, setCreatingArchiveMeta] = useState<{
    linkHistory?: ContestHistoryRecord;
    title?: string;
    contestName?: string;
    contestYear?: string;
    hostCity?: string;
    hostCountry?: string;
  } | null>(null);
  const [confirmDeleteArchiveId, setConfirmDeleteArchiveId] = useState<string | null>(null);

  const currentStanding = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  // Merge real Firestore archives with extended contestHistory metadata
  const editions = useMemo<UnifiedEdition[]>(() => {
    const usedArchiveIds = new Set<string>();
    const list: UnifiedEdition[] = [];

    for (const hist of contestHistories) {
      const linked = hist.archiveId
        ? archives.find((a) => a.id === hist.archiveId)
        : undefined;
      if (linked) usedArchiveIds.add(linked.id);
      list.push({
        key: `h_${hist.id}`,
        history: hist,
        archive: linked,
        year: hist.year || linked?.contestYear || '',
        title: hist.contestName || linked?.title || 'STAR VISION',
        edition: hist.edition,
        slogan: hist.slogan,
        hostCity: hist.hostCity || linked?.hostCity || '',
        hostCountry: hist.hostCountry || linked?.hostCountry || '',
        hostCountryCode: hist.hostCountryCode,
        stages: hist.stages,
        brandingNotes: hist.brandingNotes,
        trophyTitle: hist.trophyTitle,
        keyMoments: hist.keyMoments,
        participantsSummary: hist.participantsSummary,
      });
    }

    for (const arch of archives) {
      if (usedArchiveIds.has(arch.id)) continue;
      list.push({
        key: `a_${arch.id}`,
        archive: arch,
        year: arch.contestYear,
        title: arch.title || arch.contestName,
        edition: '',
        slogan: '',
        hostCity: arch.hostCity,
        hostCountry: arch.hostCountry,
        hostCountryCode: '',
        stages: '',
        brandingNotes: '',
        trophyTitle: '',
        keyMoments: '',
        participantsSummary: `${arch.standings.length} учасників`,
      });
    }

    return list.sort((a, b) => b.year.localeCompare(a.year));
  }, [archives, contestHistories]);

  useEffect(() => {
    if (!initialArchiveId) return;
    const match = editions.find((e) => e.archive?.id === initialArchiveId);
    if (match) setExpandedKey(match.key);
  }, [initialArchiveId, editions]);

  const years = useMemo(
    () => Array.from(new Set(editions.map((e) => e.year).filter(Boolean))).sort((a, b) => b.localeCompare(a)),
    [editions]
  );

  const filteredEditions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return editions.filter((ed) => {
      if (yearFilter !== 'all' && ed.year !== yearFilter) return false;
      if (!q) return true;
      return (
        ed.title.toLowerCase().includes(q) ||
        ed.year.toLowerCase().includes(q) ||
        ed.slogan.toLowerCase().includes(q) ||
        ed.hostCity.toLowerCase().includes(q) ||
        ed.hostCountry.toLowerCase().includes(q) ||
        ed.keyMoments.toLowerCase().includes(q) ||
        ed.archive?.winnerNameUk.toLowerCase().includes(q) ||
        ed.archive?.winnerArtist.toLowerCase().includes(q) ||
        ed.archive?.standings.some(
          (s) =>
            s.nameUk.toLowerCase().includes(q) ||
            s.artist.toLowerCase().includes(q) ||
            s.songTitle.toLowerCase().includes(q)
        )
      );
    });
  }, [editions, search, yearFilter]);

  const openCreate = () => {
    setForm({
      ...EMPTY_FORM,
      contestName: config.contestName,
      year: config.contestYear,
      hostCity: config.hostCity,
      hostCountry: config.hostCountry,
      hostCountryCode: config.hostCountryCode,
    });
    setFormOpen(true);
  };

  const openEdit = (ed: UnifiedEdition) => {
    setForm({
      id: ed.history?.id || '',
      archiveId: ed.history?.archiveId || ed.archive?.id || '',
      contestName: ed.title,
      edition: ed.edition,
      year: ed.year,
      slogan: ed.slogan,
      hostCity: ed.hostCity,
      hostCountry: ed.hostCountry,
      hostCountryCode: ed.hostCountryCode,
      stages: ed.stages,
      brandingNotes: ed.brandingNotes,
      trophyTitle: ed.trophyTitle,
      keyMoments: ed.keyMoments,
      participantsSummary: ed.participantsSummary,
      public: ed.history ? ed.history.public : true,
    });
    setFormOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.contestName.trim() || !form.year.trim()) {
      notify('validation', 'Заповніть обов’язкові поля', 'Вкажіть назву конкурсу та рік.');
      return;
    }
    setSaving(true);
    try {
      await saveContestHistory({
        id: form.id || undefined,
        archiveId: form.archiveId,
        contestName: form.contestName,
        edition: form.edition,
        year: form.year,
        slogan: form.slogan,
        hostCity: form.hostCity,
        hostCountry: form.hostCountry,
        hostCountryCode: form.hostCountryCode,
        stages: form.stages,
        brandingNotes: form.brandingNotes,
        trophyTitle: form.trophyTitle,
        keyMoments: form.keyMoments,
        participantsSummary: form.participantsSummary,
        public: form.public,
      });
      notify('success', 'Архів збережено', `Випуск «${form.contestName} (${form.year})» оновлено.`);
      setFormOpen(false);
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
            <Archive className="w-3.5 h-3.5" />
            <span>Повна історія конкурсу</span>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
            Архів випусків
          </h1>
          <p className="text-sm text-[var(--ink-secondary)] max-w-2xl">
            Усі минулі та поточний сезони: повні таблиці балів (журі + телеголосування), слогани, етапи, візуальне оформлення, трофеї, учасники та ключові моменти.
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {archives.length > 0 && (
              <button
                type="button"
                disabled={repairing}
                onClick={async () => {
                  setRepairing(true);
                  try {
                    const res = await repairAllArchivesAndCountries({
                      archives,
                      countries,
                      countryHistories,
                    });
                    const total = res.updatedArchives + res.updatedCountries + res.updatedHistories;
                    notify(
                      total > 0 ? 'success' : 'info',
                      total > 0 ? 'Країни виправлено' : 'Усе вже в порядку',
                      total > 0
                        ? `Оновлено сезонів в архіві: ${res.updatedArchives}, учасників: ${res.updatedCountries}, профілів: ${res.updatedHistories}.`
                        : 'Усі коди та назви країн в архіві вже коректні.'
                    );
                  } catch (err) {
                    notify(
                      'error',
                      'Помилка виправлення',
                      err instanceof Error ? err.message : 'Спробуйте ще раз.'
                    );
                  } finally {
                    setRepairing(false);
                  }
                }}
                className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{repairing ? 'Виправлення...' : 'Виправити країни в архіві'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setCreatingArchiveMeta({
                  contestName: config.contestName,
                  contestYear: config.contestYear,
                  hostCity: config.hostCity,
                  hostCountry: config.hostCountry,
                })
              }
              className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
            >
              <ListOrdered className="w-4 h-4 text-[var(--accent)]" />
              <span>Додати результати сезону</span>
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Додати запис історії</span>
            </button>
          </div>
        )}
      </div>

      {/* Live current season snapshot card */}
      <section className="min-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <div className="text-xs font-semibold text-[var(--ok)]">Поточний активний сезон</div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink)] mt-0.5">
              {config.contestName} · <span className="font-tabular">{config.contestYear}</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {config.hostCity}, {config.hostCountry} — {config.slogan}
            </p>
          </div>
          {config.resultsPublic && currentStanding.winner && (
            <div className="flex items-center gap-3 shrink-0">
              <CountryFlag code={currentStanding.winner.country.code} size="md" />
              <div className="text-right">
                <div className="text-xs text-[var(--ink-muted)]">Поточний лідер</div>
                <div className="font-display text-sm font-bold text-[var(--ink)]">
                  {currentStanding.winner.country.nameUk}{' '}
                  <span className="font-tabular text-[var(--accent)]">
                    {currentStanding.winner.totalPoints}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-[var(--ink-muted)]">Учасників</div>
            <div className="font-tabular text-lg font-bold text-[var(--ink)]">{countries.length}</div>
          </div>
          <div>
            <div className="text-[var(--ink-muted)]">Голосів журі</div>
            <div className="font-tabular text-lg font-bold text-[var(--ink)]">{juryVotes.length}</div>
          </div>
          <div>
            <div className="text-[var(--ink-muted)]">Телеголосів</div>
            <div className="font-tabular text-lg font-bold text-[var(--ink)]">{teleVotes.length}</div>
          </div>
          <div>
            <div className="text-[var(--ink-muted)]">Архівних випусків</div>
            <div className="font-tabular text-lg font-bold text-[var(--ink)]">{editions.length}</div>
          </div>
        </div>
      </section>

      {/* Search & Year Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setYearFilter('all')}
            className={`px-3.5 py-2 text-xs rounded-xl cursor-pointer ${
              yearFilter === 'all' ? 'min-btn-primary' : 'min-btn-secondary'
            }`}
          >
            Усі роки ({editions.length})
          </button>
          {years.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setYearFilter(yr)}
              className={`px-3.5 py-2 text-xs rounded-xl font-tabular cursor-pointer ${
                yearFilter === yr ? 'min-btn-primary' : 'min-btn-secondary'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук випуску, міста, переможця..."
            className="min-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Editions List */}
      {filteredEditions.length === 0 ? (
        <div className="min-card p-10 text-center space-y-2">
          <Archive className="w-8 h-8 text-[var(--ink-muted)] mx-auto opacity-60" />
          <p className="text-sm font-semibold text-[var(--ink)]">
            {editions.length === 0
              ? 'Історичні архіви ще не додано'
              : 'За вашим запитом нічого не знайдено'}
          </p>
          <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
            Адміністратор може архівувати завершений сезон у розділі «Адмін → Архів та база» або додати розширену історію випусків прямо тут.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEditions.map((ed, idx) => {
            const expanded = expandedKey === ed.key;
            return (
              <ScrollReveal key={ed.key} delayMs={Math.min(idx * 45, 180)}>
                <article className="min-card sv-glass-hover overflow-hidden">
                <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--ink-muted)]">
                      <span className="font-tabular font-bold text-[var(--accent)]">{ed.year}</span>
                      {ed.edition && (
                        <>
                          <span>·</span>
                          <span>{ed.edition}</span>
                        </>
                      )}
                      {(ed.hostCity || ed.hostCountry) && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {ed.hostCity}
                            {ed.hostCity && ed.hostCountry ? ', ' : ''}
                            {ed.hostCountry}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--ink)]">
                      {ed.title}
                    </h2>

                    {ed.slogan && (
                      <p className="text-xs sm:text-sm italic text-[var(--ink-secondary)]">
                        «{ed.slogan}»
                      </p>
                    )}

                    {ed.archive && (
                      <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs text-[var(--ink-secondary)]">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)]">
                          <Trophy className="w-3.5 h-3.5 text-[var(--gold)]" />
                          Переможець:
                        </span>
                        <CountryFlag code={ed.archive.winnerCode} size="sm" />
                        <span className="font-semibold text-[var(--ink)]">
                          {ed.archive.winnerNameUk}
                        </span>
                        <span>— {ed.archive.winnerArtist} («{ed.archive.winnerSong}»)</span>
                        <span className="font-tabular font-bold text-[var(--accent)]">
                          {ed.archive.winnerTotalPoints} б.
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isAdmin && ed.archive && (
                      <button
                        type="button"
                        onClick={() => setEditingArchive(ed.archive!)}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                        title="Редагувати назву сезону, учасників, місця та бали"
                      >
                        <ListOrdered className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Учасники й місця</span>
                      </button>
                    )}
                    {isAdmin && !ed.archive && ed.history && (
                      <button
                        type="button"
                        onClick={() =>
                          setCreatingArchiveMeta({
                            linkHistory: ed.history,
                            title: ed.title,
                            contestName: ed.title,
                            contestYear: ed.year,
                            hostCity: ed.hostCity,
                            hostCountry: ed.hostCountry,
                          })
                        }
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                        title="Створити таблицю балів і місць для цього випуску"
                      >
                        <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Додати результати</span>
                      </button>
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openEdit(ed)}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Опис</span>
                      </button>
                    )}
                    {isAdmin && ed.archive && (
                      confirmDeleteArchiveId === ed.archive.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteArchive(ed.archive!.id);
                                setConfirmDeleteArchiveId(null);
                                notify('success', 'Видалено', `Сезон «${ed.archive!.title}» видалено з архіву.`);
                              } catch (err) {
                                notify(
                                  'error',
                                  'Помилка',
                                  err instanceof Error ? err.message : 'Не вдалося видалити сезон.'
                                );
                              }
                            }}
                            className="min-btn-danger px-2.5 py-2 text-xs cursor-pointer"
                          >
                            Точно видалити?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteArchiveId(null)}
                            className="min-btn-secondary px-2 py-2 text-xs cursor-pointer"
                            aria-label="Скасувати видалення"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteArchiveId(ed.archive!.id)}
                          className="min-btn-danger inline-flex items-center gap-1 px-2.5 py-2 text-xs cursor-pointer"
                          title="Видалити сезон з архіву"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                    {isAdmin && ed.history && !ed.archive && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteContestHistory(ed.history!.id);
                            notify('success', 'Видалено', 'Запис історії видалено.');
                          } catch (err) {
                            notify(
                              'error',
                              'Помилка',
                              err instanceof Error ? err.message : 'Не вдалося видалити запис історії.'
                            );
                          }
                        }}
                        className="min-btn-danger inline-flex items-center gap-1 px-2.5 py-2 text-xs cursor-pointer"
                        title="Видалити метадані"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedKey(expanded ? null : ed.key)}
                      className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
                    >
                      <span>{expanded ? 'Згорнути' : 'Деталі та результати'}</span>
                      {expanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && (
                  <div className="border-t border-[var(--border)] bg-[var(--surface-muted)] p-5 sm:p-6 space-y-6">
                    {/* Metadata grid */}
                    {(ed.stages || ed.brandingNotes || ed.trophyTitle || ed.keyMoments || ed.participantsSummary) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        {ed.stages && (
                          <div className="rounded-2xl border border-[var(--border)] bg-[var(--glass-bg)] p-4 space-y-1">
                            <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                              Етапи конкурсу
                            </div>
                            <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap">
                              {ed.stages}
                            </p>
                          </div>
                        )}
                        {ed.trophyTitle && (
                          <div className="rounded-2xl border border-[var(--border)] bg-[var(--glass-bg)] p-4 space-y-1">
                            <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-[var(--accent)]" />
                              Трофей / нагорода
                            </div>
                            <p className="text-xs sm:text-sm text-[var(--ink)]">{ed.trophyTitle}</p>
                          </div>
                        )}
                        {ed.brandingNotes && (
                          <div className="rounded-2xl border border-[var(--border)] bg-[var(--glass-bg)] p-4 space-y-1">
                            <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
                              <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />
                              Візуальний стиль та брендинг
                            </div>
                            <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap">
                              {ed.brandingNotes}
                            </p>
                          </div>
                        )}
                        {ed.participantsSummary && (
                          <div className="rounded-2xl border border-[var(--border)] bg-[var(--glass-bg)] p-4 space-y-1">
                            <div className="text-xs font-bold text-[var(--ink-muted)]">Учасники</div>
                            <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap">
                              {ed.participantsSummary}
                            </p>
                          </div>
                        )}
                        {ed.keyMoments && (
                          <div className="md:col-span-2 rounded-2xl border border-[var(--border)] bg-[var(--glass-bg)] p-4 space-y-1">
                            <div className="text-xs font-bold text-[var(--ink-muted)]">
                              Ключові моменти
                            </div>
                            <p className="text-xs sm:text-sm text-[var(--ink)] whitespace-pre-wrap leading-relaxed">
                              {ed.keyMoments}
                            </p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Full Archived Standings Breakdown */}
                    {ed.archive && ed.archive.standings.length > 0 && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                          <span className="font-display font-bold text-sm text-[var(--ink)]">
                            Підсумкова таблиця балів
                          </span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-tabular">
                              Бюлетенів журі: {ed.archive.juryBallotsCount} · Телеголосів:{' '}
                              {ed.archive.teleBallotsCount} · Збережено:{' '}
                              {formatTimestamp(ed.archive.archivedAt)}
                            </span>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => setEditingArchive(ed.archive!)}
                                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Редагувати таблицю та місця</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="overflow-x-auto min-scroll rounded-2xl border border-[var(--border)] bg-[var(--glass-bg)]">
                          <table className="w-full text-left border-collapse text-sm">
                            <thead>
                              <tr className="border-b border-[var(--border)] text-xs text-[var(--ink-muted)]">
                                <th className="py-2.5 px-4 w-12">№</th>
                                <th className="py-2.5 px-4">Країна</th>
                                <th className="py-2.5 px-4">Артист · Пісня</th>
                                <th className="py-2.5 px-4 text-right">Журі</th>
                                <th className="py-2.5 px-4 text-right">Глядачі</th>
                                <th className="py-2.5 px-4 text-right">Разом</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border)]">
                              {ed.archive.standings.map((row, idx) => (
                                <tr
                                  key={`${ed.key}_${row.countryId}_${row.rank}_${idx}`}
                                  className="hover:bg-[var(--surface-hover)] transition-colors"
                                >
                                  <td className="py-2.5 px-4 font-tabular font-bold text-xs">
                                    {row.rank}
                                  </td>
                                  <td className="py-2.5 px-4">
                                    <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                                      <CountryFlag code={row.code} size="sm" />
                                      <span>{row.nameUk}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-4 text-[var(--ink-secondary)]">
                                    <span className="text-[var(--ink)] font-medium">
                                      {row.artist}
                                    </span>{' '}
                                    · «{row.songTitle}»
                                  </td>
                                  <td className="py-2.5 px-4 text-right font-tabular text-xs">
                                    {row.juryPoints}
                                  </td>
                                  <td className="py-2.5 px-4 text-right font-tabular text-xs">
                                    {row.telePoints}
                                  </td>
                                  <td className="py-2.5 px-4 text-right font-tabular font-bold text-[var(--accent)]">
                                    {row.totalPoints}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      )}

      {/* Admin Editor Modal */}
      {formOpen &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setFormOpen(false)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSubmit}
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-2xl max-h-[90vh] overflow-y-auto min-scroll p-6 space-y-4"
            >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                {form.id ? 'Редагувати історію випуску' : 'Новий запис історії конкурсу'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Назва конкурсу *</span>
                <input
                  type="text"
                  required
                  value={form.contestName}
                  onChange={(e) => setForm({ ...form, contestName: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Рік *</span>
                <input
                  type="text"
                  required
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Випуск / номер</span>
                <input
                  type="text"
                  value={form.edition}
                  onChange={(e) => setForm({ ...form, edition: e.target.value })}
                  placeholder="напр. Сезон 08"
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Прив’язати до таблиці результатів
                </span>
                <select
                  value={form.archiveId}
                  onChange={(e) => setForm({ ...form, archiveId: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                >
                  <option value="">Без прив’язки</option>
                  {archives.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} ({a.contestYear})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Місто</span>
                <input
                  type="text"
                  value={form.hostCity}
                  onChange={(e) => setForm({ ...form, hostCity: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Країна</span>
                <input
                  type="text"
                  value={form.hostCountry}
                  onChange={(e) => setForm({ ...form, hostCountry: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Слоган</span>
              <input
                type="text"
                value={form.slogan}
                onChange={(e) => setForm({ ...form, slogan: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Етапи</span>
                <textarea
                  rows={2}
                  value={form.stages}
                  onChange={(e) => setForm({ ...form, stages: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Трофей / нагорода</span>
                <input
                  type="text"
                  value={form.trophyTitle}
                  onChange={(e) => setForm({ ...form, trophyTitle: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">
                Візуальний дизайн / брендинг
              </span>
              <textarea
                rows={2}
                value={form.brandingNotes}
                onChange={(e) => setForm({ ...form, brandingNotes: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Учасники (коротко)</span>
              <textarea
                rows={2}
                value={form.participantsSummary}
                onChange={(e) => setForm({ ...form, participantsSummary: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--ink-secondary)]">Ключові моменти</span>
              <textarea
                rows={3}
                value={form.keyMoments}
                onChange={(e) => setForm({ ...form, keyMoments: e.target.value })}
                className="min-input w-full px-3 py-2 text-sm"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={form.public}
                onChange={(e) => setForm({ ...form, public: e.target.checked })}
              />
              <span>Публічно відображати в архіві</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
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
      {editingArchive && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={editingArchive}
          onClose={() => setEditingArchive(null)}
          notify={notify}
        />
      )}
      {creatingArchiveMeta && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={null}
          initialMeta={creatingArchiveMeta}
          onCreated={async (newArchiveId) => {
            const hist = creatingArchiveMeta.linkHistory;
            if (!hist) return;
            try {
              await saveContestHistory({
                id: hist.id,
                archiveId: newArchiveId,
                contestName: hist.contestName,
                edition: hist.edition,
                year: hist.year,
                slogan: hist.slogan,
                hostCity: hist.hostCity,
                hostCountry: hist.hostCountry,
                hostCountryCode: hist.hostCountryCode,
                stages: hist.stages,
                brandingNotes: hist.brandingNotes,
                trophyTitle: hist.trophyTitle,
                keyMoments: hist.keyMoments,
                participantsSummary: hist.participantsSummary,
                public: hist.public,
              });
            } catch (err) {
              notify(
                'error',
                'Помилка прив’язки',
                err instanceof Error ? err.message : 'Не вдалося прив’язати таблицю до історії.'
              );
            }
          }}
          onClose={() => setCreatingArchiveMeta(null)}
          notify={notify}
        />
      )}
    </div>
  );
}
