import { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  Globe,
  ListOrdered,
  Medal,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { copyShareLink } from '../../lib/shareLinks';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { EntryReviewsPanel } from './EntryReviewsPanel';
import { ReactionWall } from './ReactionWall';

export interface CountryDetailEntryHistory {
  archiveId: string;
  archiveTitle: string;
  year: string;
  standingIndex: number;
  rank: number;
  artist: string;
  songTitle: string;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
}

export interface CountrySemifinalEntryHistory {
  archiveId: string;
  archiveTitle: string;
  year: string;
  stageTitle: string;
  rank: number;
  artist: string;
  songTitle: string;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
  qualified: boolean;
}

export interface CountryDetailData {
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
  currentCountryDocId?: string;
  currentArtist?: string;
  currentSong?: string;
  currentPoints?: number;
  currentRank?: number;
  appearances: number;
  wins: number;
  podiums: number;
  top5: number;
  top10: number;
  bestRank: number | null;
  avgRank: number | null;
  avgPoints: number | null;
  totalPoints: number;
  entries: CountryDetailEntryHistory[];
  semifinalEntries?: CountrySemifinalEntryHistory[];
}

interface CountryDetailPageProps {
  country: CountryDetailData;
  contestYear: string;
  isAdmin: boolean;
  onBack: () => void;
  onOpenArchive: (archiveId: string) => void;
  onEditProfile: () => void;
  onEditCurrentCountry: () => void;
  onAddParticipation: () => void;
  onEditParticipation: (entry: CountryDetailEntryHistory) => void;
  onDeleteParticipation: (entry: CountryDetailEntryHistory) => Promise<void>;
  onSignIn?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

export function CountryDetailPage({
  country,
  contestYear,
  isAdmin,
  onBack,
  onOpenArchive,
  onEditProfile,
  onEditCurrentCountry,
  onAddParticipation,
  onEditParticipation,
  onDeleteParticipation,
  onSignIn,
  notify,
}: CountryDetailPageProps) {
  const [tab, setTab] = useState<'participations' | 'profile'>('participations');
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const showYearColumn = country.entries.some((e) => Boolean(e.year?.trim()));

  return (
    <div className="-mt-2 space-y-3.5 pb-16">
      {/* Top Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
          aria-label="Назад до списку країн"
          title="Назад до списку країн"
        >
          <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => copyShareLink({ country: country.code }, country.nameUk, notify)}
            className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-[var(--accent)]" />
            <span>Поділитися</span>
          </button>
          <div className="text-xs text-[var(--ink-muted)] hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={onBack}
              className="hover:text-[var(--accent)] cursor-pointer"
            >
              Історія країн
            </button>
            <span>/</span>
            <span className="font-semibold text-[var(--ink)]">{country.nameUk}</span>
          </div>
        </div>
      </div>

      {/* Country Hero Header */}
      <section className="min-card p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <CountryFlag code={country.code} size="lg" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--ink)] truncate">
                  {country.nameUk}
                </h1>
                <span className="font-mono text-xs text-[var(--ink-muted)]">{country.code}</span>
              </div>
              <div className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                {country.nameEn && country.nameEn !== country.nameUk ? `${country.nameEn} · ` : ''}
                {country.debutYear
                  ? `Дебют: ${country.debutYear}`
                  : country.isCurrent
                    ? 'Учасник поточного сезону'
                    : 'Учасник архіву'}
                {country.broadcaster ? ` · ${country.broadcaster}` : ''}
              </div>
            </div>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onEditProfile}
                className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Редагувати профіль</span>
              </button>
              <button
                type="button"
                onClick={onAddParticipation}
                className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Додати участь</span>
              </button>
            </div>
          )}
        </div>

        {/* Clean Stats Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3 pt-4 border-t border-[var(--border)] text-center">
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {country.appearances}
            </div>
            <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Участей</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--accent)]">
              {country.wins}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Перемог</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--gold)]">
              {country.podiums}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Топ-3</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {country.top5}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Топ-5</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {country.top10}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Топ-10</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {country.bestRank ?? '—'}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Найкраще</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--accent)]">
              {country.avgRank !== null ? country.avgRank.toFixed(1) : '—'}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Сер. місце</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {country.avgPoints !== null ? country.avgPoints.toFixed(1) : '—'}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Сер. бал</div>
          </div>
          <div>
            <div className="font-tabular text-lg sm:text-xl font-extrabold text-[var(--ink)]">
              {country.totalPoints}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">Усього</div>
          </div>
        </div>
      </section>

      {/* Dedicated Sub-tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] pb-3">
        <button
          type="button"
          onClick={() => setTab('participations')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer ${
            tab === 'participations' ? 'min-btn-primary' : 'min-btn-secondary'
          }`}
        >
          <ListOrdered className="w-3.5 h-3.5" />
          <span>Участі та артисти ({country.entries.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer ${
            tab === 'profile' ? 'min-btn-primary' : 'min-btn-secondary'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Профіль та історія</span>
        </button>
      </div>

      {tab === 'participations' ? (
        <div className="space-y-4">
          {/* Current season highlight */}
          {country.isCurrent && country.currentArtist && (
            <section className="min-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-semibold text-[var(--ok)]">
                  Поточний сезон{contestYear ? ` ${contestYear}` : ''}
                </div>
                <div className="font-display text-base sm:text-lg font-bold text-[var(--ink)] truncate">
                  {country.currentArtist} — «{country.currentSong}»
                </div>
                {country.currentPoints !== undefined && (
                  <div className="text-xs text-[var(--ink-muted)] font-tabular">
                    {country.currentRank ? `#${country.currentRank} місце · ` : ''}
                    <strong className="text-[var(--accent)]">{country.currentPoints} б.</strong>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {country.currentCountryDocId && (
                  <>
                    <ReactionWall
                      entryKey={`cur_${country.currentCountryDocId}`}
                      compact
                      onSignIn={onSignIn}
                      notify={notify}
                    />
                    <EntryReviewsPanel
                      entryKey={`cur_${country.currentCountryDocId}`}
                      title={`${country.currentArtist} — «${country.currentSong}»`}
                      subtitle={country.nameUk}
                      compact
                      onSignIn={onSignIn}
                      notify={notify}
                    />
                  </>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={onEditCurrentCountry}
                    className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Змінити</span>
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Archived participations table */}
          <section className="min-card overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between gap-3">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--ink)]">
                Усі виступи в конкурсах
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={onAddParticipation}
                  className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Додати участь</span>
                </button>
              )}
            </div>

            {country.entries.length === 0 ? (
              <div className="p-10 text-center text-sm text-[var(--ink-muted)]">
                Для цієї країни ще немає збережених архівних виступів.
              </div>
            ) : (
              <>
                {/* Mobile compact participation cards (zero horizontal scroll) */}
                <div className="md:hidden divide-y divide-[var(--border)]">
                  {country.entries.map((entry, idx) => {
                    const rowKey = `${entry.archiveId}_${entry.standingIndex}_${idx}`;
                    const confirming = confirmDeleteKey === rowKey;
                    const rankBadgeTone =
                      entry.rank === 1
                        ? 'bg-amber-500/18 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                        : entry.rank === 2
                          ? 'bg-slate-400/18 text-slate-700 dark:text-slate-200 border border-slate-400/35'
                          : entry.rank === 3
                            ? 'bg-orange-500/16 text-orange-700 dark:text-orange-300 border border-orange-500/35'
                            : 'bg-[var(--surface-muted)] text-[var(--ink)] border border-[var(--border)]';
                    return (
                      <div key={`m_${rowKey}`} className="p-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`inline-flex items-center justify-center min-w-[36px] h-8 px-1.5 rounded-xl font-tabular text-xs font-black shrink-0 ${rankBadgeTone}`}
                            >
                              #{entry.rank}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-[var(--ink)] flex flex-wrap items-center gap-x-1.5">
                                <span>{entry.archiveTitle}</span>
                                {entry.year && (
                                  <span className="font-tabular text-[11px] font-bold text-[var(--accent)]">
                                    · {entry.year}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-[var(--ink-secondary)] mt-0.5 leading-snug">
                                <span className="font-bold text-[var(--ink)]">{entry.artist}</span>
                                {' · '}«{entry.songTitle}»
                              </div>
                            </div>
                          </div>

                          <div className="text-right shrink-0 pl-1">
                            <div className="font-tabular text-base font-black text-[var(--accent)] leading-none">
                              {entry.totalPoints}
                            </div>
                            <div className="font-tabular text-[10px] text-[var(--ink-muted)] mt-1 whitespace-nowrap">
                              Ж {entry.juryPoints} · Г {entry.telePoints}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <div className="flex items-center gap-1.5">
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onEditParticipation(entry)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[11px] font-semibold text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Змінити</span>
                                </button>
                                {confirming ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={deletingKey === rowKey}
                                      onClick={async () => {
                                        setDeletingKey(rowKey);
                                        try {
                                          await onDeleteParticipation(entry);
                                          setConfirmDeleteKey(null);
                                        } finally {
                                          setDeletingKey(null);
                                        }
                                      }}
                                      className="px-2 py-1 rounded-lg bg-[var(--danger)] text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      Видалити
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                                      aria-label="Скасувати"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(rowKey)}
                                    className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                                    aria-label="Видалити участь із сезону"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onOpenArchive(entry.archiveId)}
                            className="min-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] cursor-pointer whitespace-nowrap"
                          >
                            <span>Сезон</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop full table */}
                <div className="hidden md:block overflow-x-auto min-scroll">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-bold text-[var(--ink-secondary)]">
                        {showYearColumn && <th className="py-3 px-4 w-20">Рік</th>}
                      <th className="py-3 px-4">Сезон</th>
                      <th className="py-3 px-4">Артист · Пісня</th>
                      <th className="py-3 px-4 text-right w-16">Місце</th>
                      <th className="py-3 px-4 text-right w-16">Журі</th>
                      <th className="py-3 px-4 text-right w-20">Глядачі</th>
                      <th className="py-3 px-4 text-right w-20">Разом</th>
                      <th className="py-3 px-4 text-right">Дії</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {country.entries.map((entry, idx) => {
                      const rowKey = `${entry.archiveId}_${entry.standingIndex}_${idx}`;
                      const confirming = confirmDeleteKey === rowKey;
                      return (
                        <tr
                          key={rowKey}
                          className="hover:bg-[var(--surface-hover)] transition-colors"
                        >
                          {showYearColumn && (
                            <td className="py-3.5 px-4 font-tabular font-extrabold text-sm text-[var(--accent)]">
                              {entry.year || '—'}
                            </td>
                          )}
                          <td className="py-3.5 px-4 font-extrabold text-[var(--ink)]">
                            {entry.archiveTitle}
                          </td>
                          <td className="py-3.5 px-4 text-[var(--ink)]">
                            <span className="font-extrabold text-[var(--ink)]">{entry.artist}</span>
                            <span className="font-bold text-[var(--ink-muted)]"> · </span>
                            <span className="font-semibold text-[var(--ink-secondary)]">
                              «{entry.songTitle}»
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-tabular font-extrabold text-sm text-[var(--ink)]">
                            #{entry.rank}
                          </td>
                          <td className="py-3.5 px-4 text-right font-tabular font-bold text-xs text-[var(--ink)]">
                            {entry.juryPoints}
                          </td>
                          <td className="py-3.5 px-4 text-right font-tabular font-bold text-xs text-[var(--ink)]">
                            {entry.telePoints}
                          </td>
                          <td className="py-3.5 px-4 text-right font-tabular font-extrabold text-sm text-[var(--accent)]">
                            {entry.totalPoints}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onEditParticipation(entry)}
                                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer"
                                    title="Змінити артиста, пісню, місце та бали"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  {confirming ? (
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={deletingKey === rowKey}
                                        onClick={async () => {
                                          setDeletingKey(rowKey);
                                          try {
                                            await onDeleteParticipation(entry);
                                            setConfirmDeleteKey(null);
                                          } finally {
                                            setDeletingKey(null);
                                          }
                                        }}
                                        className="px-2 py-1 rounded-lg bg-[var(--danger)] text-white text-[11px] font-semibold cursor-pointer"
                                      >
                                        Так
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteKey(null)}
                                        className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                                        aria-label="Скасувати"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(rowKey)}
                                      className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-muted)] cursor-pointer"
                                      title="Видалити участь із сезону"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenArchive(entry.archiveId)}
                                className="min-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)] cursor-pointer whitespace-nowrap"
                              >
                                <span>Сезон</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </>
            )}
          </section>

          {country.semifinalEntries && country.semifinalEntries.length > 0 && (
            <section className="min-card overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between gap-3">
                <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--ink)]">
                  Виступи у півфіналах ({country.semifinalEntries.length})
                </h2>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {country.semifinalEntries.map((sf, idx) => (
                  <div
                    key={`${sf.archiveId}_${sf.stageTitle}_${idx}`}
                    className="p-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--surface-hover)] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-tabular font-black text-sm text-[var(--ink)] w-8 shrink-0">
                        {sf.rank > 0 ? `#${sf.rank}` : '—'}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[var(--ink)] truncate">
                          {sf.archiveTitle}
                          {sf.year ? ` · ${sf.year}` : ''}
                          {' · '}
                          <span className="text-[var(--accent)]">{sf.stageTitle}</span>
                        </div>
                        <div className="text-xs text-[var(--ink-secondary)] truncate">
                          {sf.artist || '—'} · «{sf.songTitle || '—'}»
                          <span
                            className={`ml-2 font-semibold ${
                              sf.qualified
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            · {sf.qualified ? 'Пройшла' : 'Вибула'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-tabular">
                        <div className="text-sm font-extrabold text-[var(--accent)]">
                          {sf.totalPoints}
                        </div>
                        <div className="text-[10px] text-[var(--ink-muted)]">
                          Ж {sf.juryPoints} · Г {sf.telePoints}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenArchive(sf.archiveId)}
                        className="min-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)] cursor-pointer whitespace-nowrap"
                      >
                        <span>Сезон</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="min-card p-5 space-y-2">
            <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[var(--accent)]" />
              Загальні відомості
            </div>
            <div className="space-y-1.5 text-sm text-[var(--ink)]">
              <div>
                <span className="text-[var(--ink-muted)]">Дебют: </span>
                <span className="font-semibold font-tabular">{country.debutYear || 'Не вказано'}</span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)]">Мовник: </span>
                <span className="font-semibold">{country.broadcaster || 'Не вказано'}</span>
              </div>
              {country.bestResultNote && (
                <div className="flex items-start gap-2 pt-1 text-[var(--ink)] font-semibold">
                  <Trophy className="w-4 h-4 text-[var(--gold)] shrink-0 mt-0.5" />
                  <span>{country.bestResultNote}</span>
                </div>
              )}
            </div>
          </div>

          <div className="min-card p-5 space-y-2">
            <div className="text-xs font-bold text-[var(--ink-muted)] flex items-center gap-1.5">
              <Medal className="w-4 h-4 text-[var(--accent)]" />
              Ключові віхи
            </div>
            <p className="text-sm text-[var(--ink-secondary)] whitespace-pre-wrap leading-relaxed">
              {country.milestones || 'Віхи ще не додано.'}
            </p>
          </div>

          <div className="md:col-span-2 min-card p-5 space-y-2">
            <div className="text-xs font-bold text-[var(--ink-muted)]">Історія та нотатки</div>
            <p className="text-sm text-[var(--ink-secondary)] whitespace-pre-wrap leading-relaxed">
              {country.profileNotes || 'Детальний опис історії цієї країни ще не заповнено.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
