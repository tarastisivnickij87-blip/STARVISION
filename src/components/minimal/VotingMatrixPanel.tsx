import { useMemo, useState } from 'react';
import { Download, Eye, EyeOff, Search, Tv, Users } from 'lucide-react';
import {
  buildMatrixColumns,
  exportVotingMatrixToPng,
  MatrixMode,
} from '../../lib/exportVotingMatrixPng';
import {
  FirestoreCountry,
  FirestoreJuryVote,
  FirestoreLeaderboardRow,
  FirestoreTeleVote,
  PersistentContestConfig,
} from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

interface VotingMatrixPanelProps {
  countries: FirestoreCountry[];
  juryVotes: FirestoreJuryVote[];
  teleVotes: FirestoreTeleVote[];
  leaderboard: FirestoreLeaderboardRow[];
  config: PersistentContestConfig;
  notify?: (kind: NotificationKind, title: string, message: string) => void;
}

export function VotingMatrixPanel({
  countries,
  juryVotes,
  teleVotes,
  leaderboard,
  config,
  notify,
}: VotingMatrixPanelProps) {
  const [mode, setMode] = useState<MatrixMode>('all');
  const [sortBy, setSortBy] = useState<'rank' | 'order'>('rank');
  const [query, setQuery] = useState('');
  const [showZeroScores, setShowZeroScores] = useState(false);
  const [selectedColKey, setSelectedColKey] = useState<string | null>(null);
  const [selectedCountryId, setSelectedCountryId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const maxJuryScore = useMemo(
    () => (config.juryPoints.length > 0 ? Math.max(...config.juryPoints) : 25),
    [config.juryPoints]
  );

  const highScoreThreshold = useMemo(() => {
    const sortedDesc = [...config.juryPoints].sort((a, b) => b - a);
    return sortedDesc[2] ?? sortedDesc[1] ?? Math.max(8, Math.round(maxJuryScore * 0.65));
  }, [config.juryPoints, maxJuryScore]);

  const columns = useMemo(
    () => buildMatrixColumns(mode, countries, juryVotes, teleVotes),
    [mode, countries, juryVotes, teleVotes]
  );

  const orderedRows = useMemo(() => {
    const base = [...leaderboard];
    if (sortBy === 'order') {
      base.sort((a, b) => a.country.runningOrder - b.country.runningOrder);
    } else if (mode === 'jury') {
      base.sort(
        (a, b) =>
          b.juryPoints - a.juryPoints ||
          b.topScoreCount - a.topScoreCount ||
          b.totalPoints - a.totalPoints ||
          a.country.runningOrder - b.country.runningOrder
      );
    } else if (mode === 'tele') {
      base.sort(
        (a, b) =>
          b.telePoints - a.telePoints ||
          b.totalPoints - a.totalPoints ||
          a.country.runningOrder - b.country.runningOrder
      );
    }

    const q = query.trim().toLowerCase();
    const mapped = base.map((row, idx) => ({
      ...row,
      displayRank: sortBy === 'order' ? row.country.runningOrder : idx + 1,
    }));

    if (!q) return mapped;
    return mapped.filter(
      (r) =>
        r.country.nameUk.toLowerCase().includes(q) ||
        r.country.nameEn.toLowerCase().includes(q) ||
        r.country.code.toLowerCase().includes(q) ||
        r.country.artist.toLowerCase().includes(q)
    );
  }, [leaderboard, sortBy, mode, query]);

  const selectedColumn = useMemo(
    () => columns.find((c) => c.key === selectedColKey) ?? null,
    [columns, selectedColKey]
  );

  const selectedColBreakdown = useMemo(() => {
    if (!selectedColumn) return [];
    const byId = new Map(countries.map((c) => [c.id, c]));
    return Array.from(selectedColumn.scoresByCountryId.entries())
      .filter(([, pts]) => pts > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([countryId, pts]) => ({
        countryId,
        points: pts,
        country: byId.get(countryId),
      }));
  }, [selectedColumn, countries]);

  const handleDownloadPng = async () => {
    if (orderedRows.length === 0 || columns.length === 0) {
      notify?.('info', 'Немає голосів', 'Додайте принаймні один бюлетень, щоб експортувати матрицю.');
      return;
    }
    setExporting(true);
    try {
      const exportRows = orderedRows.map((r) => ({ ...r, rank: r.displayRank }));
      const filename = await exportVotingMatrixToPng({
        mode,
        rows: exportRows,
        columns,
        config,
        maxJuryScore,
        juryBallotsCount: juryVotes.length,
        teleBallotsCount: teleVotes.length,
      });
      notify?.('success', 'PNG збережено', `Файл ${filename} завантажено на пристрій.`);
    } catch (err) {
      notify?.(
        'error',
        'Помилка експорту',
        err instanceof Error ? err.message : 'Не вдалося згенерувати PNG-зображення.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Control bar */}
      <div className="min-card p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center border border-[var(--border)] bg-[var(--surface)] rounded-lg p-0.5 text-xs">
            {[
              { id: 'all', label: `Усі (${juryVotes.length + teleVotes.length})` },
              { id: 'jury', label: `Журі (${juryVotes.length})` },
              { id: 'tele', label: `Глядачі (${teleVotes.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMode(item.id as MatrixMode);
                  setSelectedColKey(null);
                }}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  mode === item.id
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center border border-[var(--border)] bg-[var(--surface)] rounded-lg p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSortBy('rank')}
              className={`px-2.5 py-1.5 rounded-md font-medium cursor-pointer transition-colors whitespace-nowrap ${
                sortBy === 'rank'
                  ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              За місцем
            </button>
            <button
              type="button"
              onClick={() => setSortBy('order')}
              className={`px-2.5 py-1.5 rounded-md font-medium cursor-pointer transition-colors whitespace-nowrap ${
                sortBy === 'order'
                  ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              За виступом
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowZeroScores((v) => !v)}
            className={`min-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs cursor-pointer whitespace-nowrap ${
              showZeroScores ? 'border-[var(--accent)] text-[var(--accent)]' : ''
            }`}
            title="Показати або сховати виборців без балів"
          >
            {showZeroScores ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showZeroScores ? 'Із нулями' : 'Тільки бали'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-initial min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Фільтр країн..."
              className="min-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting || columns.length === 0 || orderedRows.length === 0}
            className="min-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting ? 'Формування PNG...' : 'Завантажити PNG'}</span>
          </button>
        </div>
      </div>

      {/* Voter quick-selector strip */}
      {columns.length > 0 && (
        <div className="min-card p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
            <span className="font-semibold">
              Виборці ({columns.length}) — оберіть журі або глядача для підсвічування балів:
            </span>
            <span className="font-tabular hidden sm:inline">
              Макс. бал журі: <strong className="text-[var(--ink)]">{maxJuryScore}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto min-scroll pb-0.5">
            {columns.map((col) => {
              const isSelected = selectedColKey === col.key;
              return (
                <button
                  key={col.key}
                  type="button"
                  onClick={() => setSelectedColKey(isSelected ? null : col.key)}
                  title={`${col.fullLabel} (${col.subLabel})`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors shrink-0 ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)] font-bold'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]/60 text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                  }`}
                >
                  {col.code && col.code !== 'TV' ? (
                    <CountryFlag code={col.code} size="sm" />
                  ) : (
                    <span className="inline-flex items-center justify-center px-1 py-0.5 rounded bg-[var(--surface)] border border-[var(--border)] text-[9px] font-tabular font-bold text-[var(--warn)]">
                      TV
                    </span>
                  )}
                  <span className="font-tabular font-semibold text-[11px]">{col.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected voter inspection strip */}
      {selectedColumn && (
        <div className="min-card px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[var(--accent)]/40">
          <div className="flex items-center gap-2.5 min-w-0">
            {selectedColumn.code && selectedColumn.code !== 'TV' ? (
              <CountryFlag code={selectedColumn.code} size="sm" />
            ) : (
              <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-[var(--surface-muted)] text-[10px] font-tabular font-bold text-[var(--ink-muted)]">
                TV
              </span>
            )}
            <div className="text-xs min-w-0">
              <div className="font-semibold text-[var(--ink)] truncate">
                {selectedColumn.fullLabel} ·{' '}
                <span className="text-[var(--ink-muted)] font-normal">
                  {selectedColumn.group === 'jury'
                    ? `Журі (${selectedColumn.subLabel})`
                    : selectedColumn.subLabel}
                </span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 text-[11px] text-[var(--ink-secondary)]">
                {selectedColBreakdown.length === 0 ? (
                  <span className="text-[var(--ink-muted)]">Бали не розподілені</span>
                ) : (
                  selectedColBreakdown.map((item) => (
                    <span key={item.countryId} className="inline-flex items-center gap-1 font-tabular">
                      <strong className="text-[var(--accent)]">{item.points}</strong>
                      <span>{item.country?.nameUk || item.countryId}</span>
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSelectedColKey(null)}
            className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer shrink-0 self-start sm:self-center"
          >
            Скинути виділення
          </button>
        </div>
      )}

      {/* Matrix Cards */}
      {columns.length === 0 ? (
        <div className="min-card p-10 text-center space-y-2">
          <div className="flex justify-center text-[var(--ink-muted)]">
            {mode === 'tele' ? <Tv className="w-6 h-6" /> : <Users className="w-6 h-6" />}
          </div>
          <p className="text-sm font-medium text-[var(--ink)]">
            Поки немає поданих бюлетенів для цього режиму
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Щойно журі або глядачі проголосують, тут з’являться картки хто кому поставив бали.
          </p>
        </div>
      ) : orderedRows.length === 0 ? (
        <div className="min-card p-8 text-center text-sm text-[var(--ink-muted)]">
          За цим запитом країн не знайдено.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {orderedRows.map((row) => {
            const rowHighlighted = selectedCountryId === row.country.id;
            const visibleEntries = columns
              .map((col) => ({
                col,
                pts: col.scoresByCountryId.get(row.country.id) || 0,
                isSelf: col.homeCountryId === row.country.id,
              }))
              .filter((e) => (showZeroScores ? !e.isSelf : e.pts > 0))
              .sort((a, b) => b.pts - a.pts);

            const focusTotal =
              mode === 'jury'
                ? row.juryPoints
                : mode === 'tele'
                  ? row.telePoints
                  : row.totalPoints;

            const rankTone =
              row.displayRank === 1
                ? 'bg-amber-500/18 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                : row.displayRank === 2
                  ? 'bg-slate-400/18 text-slate-700 dark:text-slate-200 border border-slate-400/35'
                  : row.displayRank === 3
                    ? 'bg-orange-500/16 text-orange-700 dark:text-orange-300 border border-orange-500/35'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] border border-transparent';

            return (
              <article
                key={row.country.id}
                className={`min-card p-4 sm:p-5 space-y-3.5 transition-colors ${
                  rowHighlighted ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]/30' : ''
                }`}
              >
                {/* Card Header */}
                <button
                  type="button"
                  onClick={() =>
                    setSelectedCountryId(rowHighlighted ? null : row.country.id)
                  }
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-lg font-tabular text-xs font-extrabold shrink-0 ${rankTone}`}
                    >
                      {String(row.displayRank).padStart(2, '0')}
                    </span>
                    <CountryFlag code={row.country.code} size="md" />
                    <div className="min-w-0">
                      <div className="font-display text-base font-extrabold text-[var(--ink)] truncate">
                        {row.country.nameUk}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] truncate">
                        {row.country.artist || 'Виконавець'}
                        {row.country.songTitle ? ` — «${row.country.songTitle}»` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-display text-xl font-black font-tabular text-[var(--ink)] leading-none">
                      {focusTotal}
                    </div>
                    <div className="mt-1 text-[11px] font-tabular text-[var(--ink-muted)]">
                      Ж: <span className="font-semibold text-[var(--ink-secondary)]">{row.juryPoints}</span> · Г:{' '}
                      <span className="font-semibold text-[var(--ink-secondary)]">{row.telePoints}</span>
                    </div>
                  </div>
                </button>

                {/* Voter score tiles */}
                <div className="pt-3 border-t border-[var(--border)]">
                  {visibleEntries.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">
                      У цьому режимі бали від виборців ще відсутні.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {visibleEntries.map(({ col, pts }) => {
                        const isMax = pts >= maxJuryScore && pts > 0;
                        const isHigh = !isMax && pts >= highScoreThreshold && pts > 0;
                        const isColSelected = selectedColKey === col.key;

                        return (
                          <button
                            key={`${row.country.id}_${col.key}`}
                            type="button"
                            onClick={() => setSelectedColKey(isColSelected ? null : col.key)}
                            title={`${col.fullLabel} (${col.subLabel}) → ${row.country.nameUk}: ${pts} балів`}
                            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs cursor-pointer transition-colors ${
                              isColSelected
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]/40'
                                : isMax
                                  ? 'border-amber-500/45 bg-amber-500/12'
                                  : isHigh
                                    ? 'border-[var(--accent)]/35 bg-[var(--accent-soft)]/60'
                                    : 'border-[var(--border)] bg-[var(--surface-muted)]/50 hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {col.code && col.code !== 'TV' ? (
                              <CountryFlag code={col.code} size="sm" />
                            ) : (
                              <span className="text-[9px] font-tabular font-bold text-[var(--warn)]">
                                TV
                              </span>
                            )}
                            <span className="text-[11px] font-medium text-[var(--ink-secondary)]">
                              {col.shortLabel}
                            </span>
                            <span
                              className={`font-tabular font-extrabold text-xs ${
                                isMax
                                  ? 'text-amber-600 dark:text-amber-300'
                                  : isHigh
                                    ? 'text-[var(--accent)]'
                                    : pts > 0
                                      ? 'text-[var(--ink)]'
                                      : 'text-[var(--ink-muted)]'
                              }`}
                            >
                              {pts}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
