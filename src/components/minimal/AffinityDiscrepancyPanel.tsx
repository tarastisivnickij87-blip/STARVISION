import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Scale,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  computeAffinityMatrix,
  computeJuryVsTeleDiscrepancy,
  computeStabilityIndex,
} from '../../lib/contestAwards';
import {
  computeFirestoreLeaderboard,
  FirestoreCountry,
  FirestoreJuryStatus,
  FirestoreJuryVote,
  FirestoreTeleVote,
} from '../../lib/firestoreTypes';
import { useI18n } from '../../lib/i18n';
import { CountryFlag } from '../CountryFlag';

type SubSection = 'status' | 'discrepancy' | 'affinity' | 'stability';

interface AffinityDiscrepancyPanelProps {
  countriesOverride?: FirestoreCountry[];
  juryVotesOverride?: FirestoreJuryVote[];
  teleVotesOverride?: FirestoreTeleVote[];
  juryStatusesOverride?: Record<string, FirestoreJuryStatus>;
  scoresHidden?: boolean;
}

export function AffinityDiscrepancyPanel({
  countriesOverride,
  juryVotesOverride,
  teleVotesOverride,
  juryStatusesOverride,
  scoresHidden = false,
}: AffinityDiscrepancyPanelProps = {}) {
  const {
    config,
    countries: ctxCountries,
    juryVotes: ctxJuryVotes,
    teleVotes: ctxTeleVotes,
    juryStatuses: ctxJuryStatuses,
  } = useFirebase();
  const countries = countriesOverride ?? ctxCountries;
  const juryVotes = juryVotesOverride ?? ctxJuryVotes;
  const teleVotes = teleVotesOverride ?? ctxTeleVotes;
  const juryStatuses = juryStatusesOverride ?? ctxJuryStatuses;
  const { t } = useI18n();
  const [section, setSection] = useState<SubSection>('status');

  const { leaderboard } = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const affinity = useMemo(
    () => computeAffinityMatrix(countries, juryVotes),
    [countries, juryVotes]
  );

  const stability = useMemo(
    () => computeStabilityIndex(countries, juryVotes, leaderboard),
    [countries, juryVotes, leaderboard]
  );

  const discrepancy = useMemo(
    () => computeJuryVsTeleDiscrepancy(leaderboard),
    [leaderboard]
  );

  const statusRows = useMemo(() => {
    const juryVoteIds = new Set(juryVotes.filter((v) => v.locked).map((v) => v.fromCountryId));
    return countries.map((country) => {
      const publicStatus = juryStatuses[country.id];
      const submitted = Boolean(publicStatus?.submitted || juryVoteIds.has(country.id));
      return { country, submitted, updatedAt: publicStatus?.updatedAt };
    });
  }, [countries, juryStatuses, juryVotes]);

  const receivedCount = statusRows.filter((r) => r.submitted).length;
  const pctReceived =
    statusRows.length > 0 ? Math.round((receivedCount / statusRows.length) * 100) : 0;

  const tabs: Array<{ id: SubSection; label: string; icon: typeof Activity }> = [
    { id: 'status', label: t('analytics.status'), icon: CheckCircle2 },
    { id: 'discrepancy', label: t('analytics.juryVsTele'), icon: Scale },
    { id: 'affinity', label: t('analytics.affinity'), icon: HeartHandshake },
    { id: 'stability', label: t('analytics.stability'), icon: Activity },
  ];

  const scoresVisible = !scoresHidden && (juryVotes.length > 0 || teleVotes.length > 0);

  return (
    <div className="space-y-4 sv-enter">
      {/* Section selector */}
      <div className="min-card p-1.5 overflow-x-auto min-scroll">
        <div className="flex items-center gap-1 min-w-max">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Public Received / Pending Jury Status */}
      {section === 'status' && (
        <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold tracking-tight">
                {t('analytics.status')}
              </h3>
              <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                Публічний чекліст у день дедлайну — видно, хто вже здав голоси, без розкриття балів.
              </p>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-2xl font-extrabold text-[var(--accent)]">
                {receivedCount} / {statusRows.length}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)]">{pctReceived}% здано</div>
            </div>
          </div>

          <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-500"
              style={{ width: `${pctReceived}%` }}
            />
          </div>

          {statusRows.length === 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--ink-secondary)]">
              Поки у поточному сезоні немає доданих країн-учасниць.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {statusRows.map(({ country, submitted }) => (
                <div
                  key={country.id}
                  className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 transition ${
                    submitted
                      ? 'border-emerald-500/35 bg-emerald-500/10'
                      : 'border-[var(--border)] bg-[var(--surface-muted)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CountryFlag code={country.code} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{country.nameUk}</div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">
                        {country.artist}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                      submitted ? 'text-[var(--ok)]' : 'text-[var(--warn)]'
                    }`}
                  >
                    {submitted ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t('status.received')}
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        {t('status.pending')}
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. Jury vs Televote Discrepancy */}
      {section === 'discrepancy' && (
        <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-lg font-bold tracking-tight">
              {t('analytics.juryVsTele')}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Найбільші розбіжності між професійним журі та глядачами. Додатний зсув — вище в журі, від’ємний — фаворит глядачів.
            </p>
          </div>

          {!scoresVisible ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--ink-secondary)]">
              Результати голосування ще приховані або порожні. Порівняння з’явиться автоматично після відкриття результатів.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                    <th className="py-2.5 px-2 text-left">Країна</th>
                    <th className="py-2.5 px-2 text-right">Журі</th>
                    <th className="py-2.5 px-2 text-right">Глядачі</th>
                    <th className="py-2.5 px-2 text-center">Баланс</th>
                    <th className="py-2.5 px-2 text-right">Різниця місць</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {discrepancy.map((row) => {
                    const total = Math.max(1, row.juryPoints + row.telePoints);
                    const juryPct = Math.round((row.juryPoints / total) * 100);
                    const telePct = 100 - juryPct;
                    return (
                      <tr key={row.country.id} className="hover:bg-[var(--surface-hover)] transition">
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2.5">
                            <CountryFlag code={row.country.code} size="sm" />
                            <div>
                              <div className="font-semibold text-[var(--ink)]">
                                {row.country.nameUk}
                              </div>
                              <div className="text-[11px] text-[var(--ink-muted)]">
                                {row.country.artist}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums">
                          <div className="font-bold">{row.juryPoints}</div>
                          <div className="text-[11px] text-[var(--ink-muted)]">#{row.juryRank}</div>
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums">
                          <div className="font-bold">{row.telePoints}</div>
                          <div className="text-[11px] text-[var(--ink-muted)]">#{row.teleRank}</div>
                        </td>
                        <td className="py-2.5 px-2 w-40">
                          <div className="h-2.5 rounded-full overflow-hidden flex bg-[var(--surface-muted)]">
                            <div
                              className="bg-sky-400 transition-all"
                              style={{ width: `${juryPct}%` }}
                              title={`Журі: ${juryPct}%`}
                            />
                            <div
                              className="bg-amber-400 transition-all"
                              style={{ width: `${telePct}%` }}
                              title={`Глядачі: ${telePct}%`}
                            />
                          </div>
                          <div className="flex justify-between text-[10px] text-[var(--ink-muted)] mt-0.5 tabular-nums">
                            <span>{juryPct}%</span>
                            <span>{telePct}%</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums font-bold">
                          {row.rankDiff === 0 ? (
                            <span className="text-[var(--ink-muted)]">0</span>
                          ) : row.rankDiff > 0 ? (
                            <span className="text-sky-400">Журі +{row.rankDiff}</span>
                          ) : (
                            <span className="text-amber-400">Теле +{Math.abs(row.rankDiff)}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. Affinity Matrix / Mutual High Scores */}
      {section === 'affinity' && (
        <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <h3 className="text-lg font-bold tracking-tight">{t('analytics.affinity')}</h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Аналіз, які пари країн найчастіше та найщедріше підтримують одна одну у голосуванні журі.
            </p>
          </div>

          {!scoresVisible || affinity.topPairs.length === 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--ink-secondary)]">
              Потрібні відкриті бюлетені журі, щоб побудувати матрицю симпатій.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                  Найсильніші пари сезону
                </div>
                {affinity.topPairs.map((pair, idx) => (
                  <div
                    key={`${pair.fromCode}-${pair.toCode}-${idx}`}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CountryFlag code={pair.fromCode} size="sm" />
                      <span className="text-xs font-semibold truncate">{pair.fromName}</span>
                      <span className="text-[var(--ink-muted)] text-xs">⇄</span>
                      <CountryFlag code={pair.toCode} size="sm" />
                      <span className="text-xs font-semibold truncate">{pair.toName}</span>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-sm font-extrabold text-[var(--accent)]">
                        {pair.combined}
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {pair.pointsGiven} / {pair.pointsBack}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--ok)]">
                  Взаємна симпатія ({affinity.mutualPairs.length})
                </div>
                {affinity.mutualPairs.length === 0 ? (
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs text-[var(--ink-secondary)]">
                    Поки немає пар із взаємними балами в обидва боки.
                  </div>
                ) : (
                  affinity.mutualPairs.map((pair, idx) => (
                    <div
                      key={`m-${pair.fromCode}-${pair.toCode}-${idx}`}
                      className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CountryFlag code={pair.fromCode} size="sm" />
                        <span className="text-xs font-semibold truncate">{pair.fromName}</span>
                        <span className="text-[var(--ok)] text-xs">♥</span>
                        <CountryFlag code={pair.toCode} size="sm" />
                        <span className="text-xs font-semibold truncate">{pair.toName}</span>
                      </div>
                      <div className="text-xs font-bold text-[var(--ok)] tabular-nums shrink-0">
                        {pair.pointsGiven} + {pair.pointsBack}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Stability Index */}
      {section === 'stability' && (
        <div className="sv-glass rounded-2xl p-5 sm:p-6 space-y-4">
          <div>
            <h3 className="text-lg font-bold tracking-tight">{t('analytics.stability')}</h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Показує, наскільки рівномірно та узгоджено із загальною таблицею голосує кожне журі (0–100).
            </p>
          </div>

          {!scoresVisible ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-6 text-center text-sm text-[var(--ink-secondary)]">
              Індекс стабільності стане доступним, коли відкриються голоси журі.
            </div>
          ) : (
            <div className="space-y-2.5">
              {stability
                .filter((s) => s.submitted)
                .sort((a, b) => b.stabilityIndex - a.stabilityIndex)
                .map((row) => (
                  <div
                    key={row.country.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <CountryFlag code={row.country.code} size="sm" />
                        <div>
                          <div className="text-sm font-bold">{row.country.nameUk}</div>
                          <div className="text-[11px] text-[var(--ink-muted)] tabular-nums">
                            Збіг із підсумком: {row.alignmentPct}% · Рівномірність: {row.entropy}%
                          </div>
                        </div>
                      </div>
                      <div className="text-lg font-extrabold text-[var(--accent)] tabular-nums">
                        {row.stabilityIndex}
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--surface)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent)] transition-all duration-500"
                        style={{ width: `${row.stabilityIndex}%` }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
