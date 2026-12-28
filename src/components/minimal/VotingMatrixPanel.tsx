import { useMemo, useState } from 'react';
import { Download, Search, Tv, Users } from 'lucide-react';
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
      <div className="min-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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

      {/* Selected voter inspection strip */}
      {selectedColumn && (
        <div className="min-card px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4 border-l-[var(--accent)]">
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

      {/* Matrix body */}
      {columns.length === 0 ? (
        <div className="min-card p-10 text-center space-y-2">
          <div className="flex justify-center text-[var(--ink-muted)]">
            {mode === 'tele' ? <Tv className="w-6 h-6" /> : <Users className="w-6 h-6" />}
          </div>
          <p className="text-sm font-medium text-[var(--ink)]">
            Поки немає поданих бюлетенів для цього режиму
          </p>
          <p className="text-xs text-[var(--ink-muted)]">
            Щойно журі або глядачі проголосують, тут з’явиться повна матриця хто кому поставив бали.
          </p>
        </div>
      ) : (
        <div className="min-card overflow-hidden">
          <div className="overflow-x-auto min-scroll">
            <table className="w-full border-collapse text-xs">
              <thead>
                {mode === 'all' && juryVotes.length > 0 && teleVotes.length > 0 && (
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[10px] uppercase tracking-wider font-semibold">
                    <th
                      colSpan={2}
                      className="sticky left-0 z-20 bg-[var(--surface)] py-1.5 px-3 text-left text-[var(--ink-muted)] border-r border-[var(--border)]"
                    >
                      Учасник
                    </th>
                    <th
                      colSpan={juryVotes.length}
                      className="py-1.5 px-2 text-center text-[var(--accent)] border-r border-[var(--border)]"
                    >
                      Журі ({juryVotes.length})
                    </th>
                    <th
                      colSpan={teleVotes.length}
                      className="py-1.5 px-2 text-center text-[var(--warn)] border-r border-[var(--border)]"
                    >
                      Глядачі ({teleVotes.length})
                    </th>
                    <th colSpan={3} className="py-1.5 px-2 text-center text-[var(--ink-muted)]">
                      Підсумок
                    </th>
                  </tr>
                )}

                <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[11px] text-[var(--ink-muted)]">
                  <th className="sticky left-0 z-20 bg-[var(--surface)] py-2.5 px-3 w-11 text-center font-semibold">
                    {sortBy === 'order' ? '№' : '#'}
                  </th>
                  <th className="sticky left-11 z-20 bg-[var(--surface)] py-2.5 px-3 min-w-[175px] text-left font-semibold border-r border-[var(--border)]">
                    Країна
                  </th>

                  {columns.map((col) => {
                    const isSelected = selectedColKey === col.key;
                    return (
                      <th
                        key={col.key}
                        onClick={() => setSelectedColKey(isSelected ? null : col.key)}
                        title={`${col.fullLabel} (${col.subLabel}) — натисніть, щоб переглянути розбивку`}
                        className={`py-2 px-1.5 min-w-[46px] text-center cursor-pointer transition-colors select-none border-r border-[var(--border)] ${
                          isSelected
                            ? 'bg-[var(--accent-soft)] text-[var(--ink)]'
                            : 'hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <div className="flex flex-col items-center gap-1">
                          {col.code && col.code !== 'TV' ? (
                            <CountryFlag code={col.code} size="sm" />
                          ) : (
                            <span className="inline-flex items-center justify-center w-6 h-4 rounded bg-[var(--surface)] border border-[var(--border)] text-[9px] font-tabular font-bold text-[var(--warn)]">
                              TV
                            </span>
                          )}
                          <span className="font-tabular font-bold text-[10px] text-[var(--ink)] leading-none">
                            {col.shortLabel}
                          </span>
                          <span
                            className="text-[9px] text-[var(--ink-muted)] max-w-[44px] truncate leading-none"
                          >
                            {col.group === 'jury' ? col.subLabel : col.fullLabel}
                          </span>
                        </div>
                      </th>
                    );
                  })}

                  <th className="py-2.5 px-2.5 text-right font-semibold min-w-[52px]">Журі</th>
                  <th className="py-2.5 px-2.5 text-right font-semibold min-w-[56px]">Гляд.</th>
                  <th className="py-2.5 px-3 text-right font-bold text-[var(--accent)] min-w-[60px]">
                    Разом
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--border)]">
                {orderedRows.map((row) => {
                  const rowHighlighted = selectedCountryId === row.country.id;
                  return (
                    <tr
                      key={row.country.id}
                      onClick={() =>
                        setSelectedCountryId(rowHighlighted ? null : row.country.id)
                      }
                      className={`transition-colors cursor-pointer ${
                        rowHighlighted ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      <td className="sticky left-0 z-10 bg-[var(--surface)] py-2.5 px-3 text-center font-tabular font-semibold text-[var(--ink-muted)]">
                        {String(row.displayRank).padStart(2, '0')}
                      </td>

                      <td className="sticky left-11 z-10 bg-[var(--surface)] py-2.5 px-3 border-r border-[var(--border)]">
                        <div className="flex items-center gap-2 min-w-0">
                          <CountryFlag code={row.country.code} size="sm" />
                          <span className="font-medium text-[var(--ink)] truncate max-w-[140px]">
                            {row.country.nameUk}
                          </span>
                        </div>
                      </td>

                      {columns.map((col) => {
                        const isSelf = col.homeCountryId === row.country.id;
                        const pts = col.scoresByCountryId.get(row.country.id) || 0;
                        const colHighlighted = selectedColKey === col.key;
                        const isMax = pts >= maxJuryScore && pts > 0;
                        const isHigh = !isMax && pts >= highScoreThreshold && pts > 0;

                        return (
                          <td
                            key={`${row.country.id}_${col.key}`}
                            title={`${col.fullLabel} (${col.subLabel}) → ${row.country.nameUk}: ${pts} балів`}
                            className={`py-2 px-1 text-center font-tabular border-r border-[var(--border)] ${
                              colHighlighted ? 'bg-[var(--accent-soft)]' : ''
                            }`}
                          >
                            {pts > 0 ? (
                              <span
                                className={`inline-flex items-center justify-center min-w-[28px] h-6 px-1 rounded-md text-xs ${
                                  isMax
                                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 font-extrabold border border-amber-500/35'
                                    : isHigh
                                      ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-bold'
                                      : 'text-[var(--ink-secondary)] font-semibold'
                                }`}
                              >
                                {pts}
                              </span>
                            ) : (
                              <span className="text-[var(--ink-muted)] opacity-35">
                                {isSelf ? '×' : '·'}
                              </span>
                            )}
                          </td>
                        );
                      })}

                      <td className="py-2.5 px-2.5 text-right font-tabular text-[var(--ink-secondary)]">
                        {row.juryPoints}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-tabular text-[var(--ink-secondary)]">
                        {row.telePoints}
                      </td>
                      <td className="py-2.5 px-3 text-right font-tabular font-bold text-[var(--ink)]">
                        {row.totalPoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-2.5 border-t border-[var(--border)] bg-[var(--surface-muted)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
            <span>
              Натисніть на заголовок колонки, щоб побачити повний бюлетень виборця, або на рядок країни.
            </span>
            <span className="font-tabular">
              Макс. бал журі: <strong className="text-[var(--ink)]">{maxJuryScore}</strong> · «×» — країна не голосує за себе
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
