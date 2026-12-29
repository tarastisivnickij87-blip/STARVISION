import { useEffect, useMemo, useState } from 'react';
import { Download, Lock, Pencil, Trophy } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { computeSeasonNominations } from '../../lib/contestAwards';
import { exportStandingsToPng } from '../../lib/exportVotingMatrixPng';
import { computeFirestoreLeaderboard, FirestoreArchive } from '../../lib/firestoreTypes';
import { useI18n } from '../../lib/i18n';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { AffinityDiscrepancyPanel } from './AffinityDiscrepancyPanel';
import { ArchiveSeasonEditorModal } from './ArchiveSeasonEditorModal';
import { VotingMatrixPanel } from './VotingMatrixPanel';

interface LeaderboardViewProps {
  notify?: (kind: NotificationKind, title: string, message: string) => void;
}

export function LeaderboardView({ notify }: LeaderboardViewProps) {
  const { config, countries, juryVotes, teleVotes, archives, isAdmin } = useFirebase();
  const { t } = useI18n();
  const [tab, setTab] = useState<'combined' | 'jury' | 'tele' | 'matrix' | 'analytics' | 'archive'>('combined');
  const [selectedArchiveId, setSelectedArchiveId] = useState<string>('');
  const [editingArchive, setEditingArchive] = useState<FirestoreArchive | null>(null);

  useEffect(() => {
    if (archives.length > 0 && !archives.some((a) => a.id === selectedArchiveId)) {
      setSelectedArchiveId(archives[0].id);
    }
  }, [archives, selectedArchiveId]);

  const { leaderboard, winner } = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const seasonNominations = useMemo(
    () => computeSeasonNominations(leaderboard, countries, juryVotes, teleVotes),
    [leaderboard, countries, juryVotes, teleVotes]
  );

  const sortedRows = useMemo(() => {
    const copy = [...leaderboard];
    if (tab === 'jury') {
      copy.sort(
        (a, b) =>
          b.juryPoints - a.juryPoints ||
          b.topScoreCount - a.topScoreCount ||
          b.totalPoints - a.totalPoints ||
          a.country.runningOrder - b.country.runningOrder
      );
    }
    if (tab === 'tele') {
      copy.sort(
        (a, b) =>
          b.telePoints - a.telePoints ||
          b.totalPoints - a.totalPoints ||
          a.country.runningOrder - b.country.runningOrder
      );
    }
    return copy.map((row, idx) => ({ ...row, displayRank: idx + 1 }));
  }, [leaderboard, tab]);

  const maxScore = Math.max(
    1,
    ...sortedRows.map((r) =>
      tab === 'jury' ? r.juryPoints : tab === 'tele' ? r.telePoints : r.totalPoints
    )
  );

  const selectedArchive = useMemo(
    () => archives.find((a) => a.id === selectedArchiveId) ?? archives[0] ?? null,
    [archives, selectedArchiveId]
  );

  const archiveMaxScore = useMemo(() => {
    if (!selectedArchive || selectedArchive.standings.length === 0) return 1;
    return Math.max(1, ...selectedArchive.standings.map((s) => s.totalPoints));
  }, [selectedArchive]);

  const visible = config.resultsPublic || isAdmin;
  const [exportingPng, setExportingPng] = useState(false);

  const handleExportCurrentTablePng = async () => {
    setExportingPng(true);
    try {
      if (tab === 'archive' && selectedArchive) {
        const filename = await exportStandingsToPng({
          title: `${selectedArchive.title} · Архівні результати`,
          subtitle: `${selectedArchive.hostCity}, ${selectedArchive.hostCountry} · ${selectedArchive.contestYear}`,
          rows: selectedArchive.standings,
          focusMetric: 'total',
          filenameSlug: `starvision-archive-${selectedArchive.contestYear}`,
          footerText: config.footerText || config.contestName,
        });
        notify?.('success', 'PNG збережено', `Файл ${filename} завантажено.`);
      } else {
        const subtitle =
          tab === 'jury'
            ? `Голосування журі · ${config.contestName} ${config.contestYear}`
            : tab === 'tele'
              ? `Телеголосування глядачів · ${config.contestName} ${config.contestYear}`
              : `Підсумкова таблиця · ${config.contestName} ${config.contestYear}`;
        const filename = await exportStandingsToPng({
          title: `${config.mainTitle || 'STAR VISION'} · Результати`,
          subtitle,
          rows: sortedRows.map((r) => ({
            rank: r.displayRank,
            code: r.country.code,
            nameUk: r.country.nameUk,
            artist: r.country.artist,
            songTitle: r.country.songTitle,
            juryPoints: r.juryPoints,
            telePoints: r.telePoints,
            totalPoints: r.totalPoints,
          })),
          focusMetric: tab === 'jury' ? 'jury' : tab === 'tele' ? 'tele' : 'total',
          filenameSlug: `starvision-results-${tab}-${config.contestYear}`,
          footerText: config.footerText || config.contestName,
        });
        notify?.('success', 'PNG збережено', `Файл ${filename} завантажено.`);
      }
    } catch (err) {
      notify?.(
        'error',
        'Помилка експорту',
        err instanceof Error ? err.message : 'Не вдалося сформувати PNG.'
      );
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink)]">
            Результати
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Синхронізований підрахунок балів журі та телеголосування.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex flex-wrap items-center border border-[var(--border)] bg-[var(--surface)] rounded-lg p-0.5 text-xs">
            {[
              { id: 'combined', label: 'Загальний' },
              { id: 'jury', label: 'Журі' },
              { id: 'tele', label: 'Глядачі' },
              { id: 'matrix', label: 'Матриця балів' },
              { id: 'analytics', label: t('analytics.tab') },
              { id: 'archive', label: `Архів (${archives.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-1.5 rounded-md font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab !== 'matrix' &&
            tab !== 'analytics' &&
            ((tab === 'archive' && Boolean(selectedArchive)) ||
              (visible && sortedRows.length > 0)) && (
              <button
                type="button"
                disabled={exportingPng}
                onClick={handleExportCurrentTablePng}
                className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0"
                title="Зберегти цю таблицю як зображення PNG"
              >
                <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{exportingPng ? 'PNG...' : 'Експорт PNG'}</span>
              </button>
            )}
        </div>
      </div>

      {tab === 'analytics' ? (
        <AffinityDiscrepancyPanel />
      ) : !visible && tab !== 'archive' ? (
        <div className="min-card p-10 text-center space-y-2">
          <Lock className="w-6 h-6 text-[var(--ink-muted)] mx-auto" />
          <p className="text-sm text-[var(--ink-muted)]">
            Таблиця результатів тимчасово прихована адміністратором до моменту оголошення.
          </p>
        </div>
      ) : tab === 'archive' ? (
        archives.length === 0 ? (
          <div className="min-card p-10 text-center space-y-2">
            <Trophy className="w-6 h-6 text-[var(--ink-muted)] mx-auto" />
            <p className="text-sm text-[var(--ink-muted)]">
              Архів попередніх конкурсів поки порожній.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Separate clickable tabs for every archived contest */}
            <div className="flex flex-wrap gap-2">
              {archives.map((arch) => {
                const active = selectedArchive?.id === arch.id;
                return (
                  <button
                    key={arch.id}
                    type="button"
                    onClick={() => setSelectedArchiveId(arch.id)}
                    className={`px-4 py-2 text-xs font-semibold rounded-2xl cursor-pointer transition-all whitespace-nowrap ${
                      active ? 'min-btn-primary' : 'min-btn-secondary'
                    }`}
                  >
                    <span className="font-tabular mr-1.5 opacity-80">{arch.contestYear}</span>
                    <span>{arch.title}</span>
                  </button>
                );
              })}
            </div>

            {selectedArchive && (
              <ScrollReveal key={selectedArchive.id}>
                <div className="space-y-5">
                  <div className="min-card p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <CountryFlag code={selectedArchive.winnerCode} size="lg" />
                      <div>
                        <div className="text-xs text-[var(--ink-muted)]">
                          {selectedArchive.hostCity}, {selectedArchive.hostCountry} ·{' '}
                          <span className="font-tabular">{selectedArchive.contestYear}</span> ·{' '}
                          Учасників: <span className="font-tabular">{selectedArchive.standings.length}</span>
                        </div>
                        <div className="font-display text-xl font-bold text-[var(--ink)]">
                          {selectedArchive.title}
                        </div>
                        <div className="text-xs text-[var(--ink-secondary)]">
                          Переможець: <strong className="text-[var(--ink)]">{selectedArchive.winnerNameUk}</strong> ·{' '}
                          {selectedArchive.winnerArtist} — «{selectedArchive.winnerSong}»
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingArchive(selectedArchive)}
                          className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Змінити результати</span>
                        </button>
                      )}
                      <div className="text-right font-tabular">
                        <div className="text-[11px] text-[var(--ink-muted)]">Переможний бал</div>
                        <div className="text-2xl font-bold text-[var(--accent)]">
                          {selectedArchive.winnerTotalPoints}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Full standings table — ALL participants (no 1-8 truncation) */}
                  <div className="min-card overflow-hidden">
                    <div className="overflow-x-auto min-scroll">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--ink-muted)]">
                            <th className="py-2.5 px-4 w-14">Місце</th>
                            <th className="py-2.5 px-4">Країна</th>
                            <th className="py-2.5 px-4 hidden md:table-cell">Артист · Пісня</th>
                            <th className="py-2.5 px-4 text-right w-20">Журі</th>
                            <th className="py-2.5 px-4 text-right w-20">Глядачі</th>
                            <th className="py-2.5 px-4 text-right w-24">Разом</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                          {selectedArchive.standings.map((s, idx) => {
                            const widthPct = Math.round((s.totalPoints / archiveMaxScore) * 100);
                            return (
                              <tr key={`${s.countryId}_${s.rank}_${idx}`} className="hover:bg-[var(--surface-hover)]">
                                <td className="py-3 px-4 font-tabular text-xs font-semibold text-[var(--ink-muted)]">
                                  {String(s.rank).padStart(2, '0')}
                                </td>
                                <td className="py-3 px-4 min-w-[180px]">
                                  <div className="flex items-center gap-2.5 font-medium text-[var(--ink)]">
                                    <CountryFlag code={s.code} size="sm" />
                                    <span>{s.nameUk}</span>
                                  </div>
                                  <div className="mt-1.5 h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                                    <div
                                      className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
                                      style={{ width: `${widthPct}%` }}
                                    />
                                  </div>
                                </td>
                                <td className="py-3 px-4 hidden md:table-cell text-xs text-[var(--ink-secondary)]">
                                  {s.artist} · «{s.songTitle}»
                                </td>
                                <td className="py-3 px-4 text-right font-tabular text-xs text-[var(--ink-secondary)]">
                                  {s.juryPoints}
                                </td>
                                <td className="py-3 px-4 text-right font-tabular text-xs text-[var(--ink-secondary)]">
                                  {s.telePoints}
                                </td>
                                <td className="py-3 px-4 text-right font-tabular font-bold text-[var(--ink)]">
                                  {s.totalPoints}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            )}
          </div>
        )
      ) : tab === 'matrix' ? (
        <VotingMatrixPanel
          countries={countries}
          juryVotes={juryVotes}
          teleVotes={teleVotes}
          leaderboard={leaderboard}
          config={config}
          notify={notify}
        />
      ) : (
        <div className="space-y-5">
          {winner && (
            <ScrollReveal>
              <div className="min-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CountryFlag code={winner.country.code} size="lg" />
                  <div>
                    <div className="text-xs text-[var(--ink-muted)]">Поточний лідер</div>
                    <div className="font-display text-xl font-bold text-[var(--ink)]">
                      {winner.country.nameUk}
                    </div>
                    <div className="text-xs text-[var(--ink-secondary)]">
                      {winner.country.artist} · «{winner.country.songTitle}»
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-6 font-tabular">
                  <div className="text-right">
                    <div className="text-[11px] text-[var(--ink-muted)]">Журі</div>
                    <div className="text-base font-semibold text-[var(--ink-secondary)]">
                      {winner.juryPoints}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[var(--ink-muted)]">Глядачі</div>
                    <div className="text-base font-semibold text-[var(--ink-secondary)]">
                      {winner.telePoints}
                    </div>
                  </div>
                  <div className="text-right pl-4 border-l border-[var(--border)]">
                    <div className="text-[11px] text-[var(--ink-muted)]">Разом</div>
                    <div className="text-2xl font-bold text-[var(--accent)]">
                      {winner.totalPoints}
                    </div>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          )}

          <ScrollReveal delayMs={60}>
            <div className="min-card overflow-hidden">
              <div className="overflow-x-auto min-scroll">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--ink-muted)]">
                      <th className="py-2.5 px-4 w-14">Місце</th>
                      <th className="py-2.5 px-4">Країна</th>
                      <th className="py-2.5 px-4 hidden md:table-cell">Артист · Пісня</th>
                      <th className="py-2.5 px-4 text-right w-20">Журі</th>
                      <th className="py-2.5 px-4 text-right w-20">Глядачі</th>
                      <th className="py-2.5 px-4 text-right w-24">Разом</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {sortedRows.map((row) => {
                      const score =
                        tab === 'jury'
                          ? row.juryPoints
                          : tab === 'tele'
                            ? row.telePoints
                            : row.totalPoints;
                      const widthPct = Math.round((score / maxScore) * 100);
                      return (
                        <tr key={row.country.id} className="hover:bg-[var(--surface-hover)]">
                          <td className="py-3 px-4 font-tabular text-xs font-semibold text-[var(--ink-muted)]">
                            {String(row.displayRank).padStart(2, '0')}
                          </td>
                          <td className="py-3 px-4 min-w-[180px]">
                            <div className="flex items-center gap-2.5 font-medium text-[var(--ink)]">
                              <CountryFlag code={row.country.code} size="sm" />
                              <span>{row.country.nameUk}</span>
                            </div>
                            <div className="mt-1.5 h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                              <div
                                className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
                                style={{ width: `${widthPct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-4 hidden md:table-cell text-xs text-[var(--ink-secondary)]">
                            {row.country.artist} · «{row.country.songTitle}»
                          </td>
                          <td className="py-3 px-4 text-right font-tabular text-xs text-[var(--ink-secondary)]">
                            {row.juryPoints}
                          </td>
                          <td className="py-3 px-4 text-right font-tabular text-xs text-[var(--ink-secondary)]">
                            {row.telePoints}
                          </td>
                          <td className="py-3 px-4 text-right font-tabular font-bold text-[var(--ink)]">
                            {row.totalPoints}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </ScrollReveal>

          {seasonNominations.length > 0 && (
            <ScrollReveal>
              <div className="space-y-3 pt-2">
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  Автоматичні номінації сезону
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {seasonNominations.map((nom) => (
                    <div
                      key={nom.id}
                      className="min-card sv-card-hover p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {nom.countryCode && <CountryFlag code={nom.countryCode} size="sm" />}
                        <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                            {nom.title}
                          </div>
                          <div className="text-sm font-bold text-[var(--ink)] truncate">
                            {nom.winnerLabel}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                            {nom.sublabel}
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-[var(--ink)] font-tabular whitespace-nowrap shrink-0">
                        {nom.valueLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </ScrollReveal>
          )}
        </div>
      )}
      {editingArchive && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={editingArchive}
          onClose={() => setEditingArchive(null)}
          notify={notify ?? (() => {})}
        />
      )}
    </div>
  );
}
