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
    <div className="space-y-4">
      {/* Section selector */}
      <div className="min-card p-2">
        <div className="flex flex-wrap items-center gap-1.5">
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
        <div className="space-y-4">
          <div className="min-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
                  {t('analytics.status')}
                </h3>
                <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
                  Публічний чекліст у день дедлайну — видно, хто вже здав голоси, без розкриття балів.
                </p>
              </div>
              <div className="text-right font-tabular">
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
          </div>

          {statusRows.length === 0 ? (
            <div className="min-card p-8 text-center text-sm text-[var(--ink-secondary)]">
              Поки у поточному сезоні немає доданих країн-учасниць.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {statusRows.map(({ country, submitted }) => (
                <div
                  key={country.id}
                  className={`min-card px-4 py-3 flex items-center justify-between gap-2.5 transition ${
                    submitted ? 'border-emerald-500/35' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CountryFlag code={country.code} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--ink)] truncate">
                        {country.nameUk}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">
                        {country.artist || 'Учасник сезону'}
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

      {/* 2. Jury vs Televote Discrepancy (Card Layout) */}
      {section === 'discrepancy' && (
        <div className="space-y-4">
          <div className="min-card p-5">
            <h3 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
              {t('analytics.juryVsTele')}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Найбільші розбіжності між професійним журі та глядачами. Додатний зсув — вище в журі, від’ємний — фаворит глядачів.
            </p>
          </div>

          {!scoresVisible ? (
            <div className="min-card p-8 text-center text-sm text-[var(--ink-secondary)]">
              Результати голосування ще приховані або порожні. Порівняння з’явиться автоматично після відкриття результатів.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {discrepancy.map((row) => {
                const total = Math.max(1, row.juryPoints + row.telePoints);
                const juryPct = Math.round((row.juryPoints / total) * 100);
                const telePct = 100 - juryPct;
                return (
                  <article key={row.country.id} className="min-card p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlag code={row.country.code} size="md" />
                        <div className="min-w-0">
                          <div className="font-display text-sm font-extrabold text-[var(--ink)] truncate">
                            {row.country.nameUk}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] truncate">
                            {row.country.artist}
                          </div>
                        </div>
                      </div>

                      <div className="font-tabular text-xs font-extrabold whitespace-nowrap shrink-0">
                        {row.rankDiff === 0 ? (
                          <span className="text-[var(--ink-muted)]">Збіг 0</span>
                        ) : row.rankDiff > 0 ? (
                          <span className="text-sky-500 dark:text-sky-400">
                            Журі +{row.rankDiff}
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400">
                            Теле +{Math.abs(row.rankDiff)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border)] font-tabular">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-500 dark:text-sky-400">
                          Журі
                        </div>
                        <div className="flex items-baseline gap-1.5 mt-0.5">
                          <span className="text-base font-extrabold text-[var(--ink)]">
                            {row.juryPoints}
                          </span>
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            (#{row.juryRank})
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                          Глядачі
                        </div>
                        <div className="flex items-baseline justify-end gap-1.5 mt-0.5">
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            (#{row.teleRank})
                          </span>
                          <span className="text-base font-extrabold text-[var(--ink)]">
                            {row.telePoints}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="h-2 rounded-full overflow-hidden flex bg-[var(--surface-muted)]">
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
                      <div className="flex justify-between text-[10px] text-[var(--ink-muted)] font-tabular">
                        <span>Журі {juryPct}%</span>
                        <span>Глядачі {telePct}%</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 3. Affinity Matrix / Mutual High Scores (Card Layout) */}
      {section === 'affinity' && (
        <div className="space-y-4">
          <div className="min-card p-5">
            <h3 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
              {t('analytics.affinity')}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Аналіз, які пари країн найчастіше та найщедріше підтримують одна одну у голосуванні журі.
            </p>
          </div>

          {!scoresVisible || affinity.topPairs.length === 0 ? (
            <div className="min-card p-8 text-center text-sm text-[var(--ink-secondary)]">
              Потрібні відкриті бюлетені журі, щоб побудувати матрицю симпатій.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)] px-1">
                  Найсильніші пари сезону
                </div>
                {affinity.topPairs.map((pair, idx) => (
                  <div
                    key={`${pair.fromCode}-${pair.toCode}-${idx}`}
                    className="min-card p-3.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CountryFlag code={pair.fromCode} size="sm" />
                      <span className="text-xs font-bold text-[var(--ink)] truncate">
                        {pair.fromName}
                      </span>
                      <span className="text-[var(--ink-muted)] text-xs">⇄</span>
                      <CountryFlag code={pair.toCode} size="sm" />
                      <span className="text-xs font-bold text-[var(--ink)] truncate">
                        {pair.toName}
                      </span>
                    </div>
                    <div className="text-right font-tabular shrink-0">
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
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--ok)] px-1">
                  Взаємна симпатія ({affinity.mutualPairs.length})
                </div>
                {affinity.mutualPairs.length === 0 ? (
                  <div className="min-card p-4 text-xs text-[var(--ink-secondary)]">
                    Поки немає пар із взаємними балами в обидва боки.
                  </div>
                ) : (
                  affinity.mutualPairs.map((pair, idx) => (
                    <div
                      key={`m-${pair.fromCode}-${pair.toCode}-${idx}`}
                      className="min-card border-emerald-500/35 p-3.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <CountryFlag code={pair.fromCode} size="sm" />
                        <span className="text-xs font-bold text-[var(--ink)] truncate">
                          {pair.fromName}
                        </span>
                        <span className="text-[var(--ok)] text-xs">♥</span>
                        <CountryFlag code={pair.toCode} size="sm" />
                        <span className="text-xs font-bold text-[var(--ink)] truncate">
                          {pair.toName}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-[var(--ok)] font-tabular shrink-0">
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

      {/* 4. Stability Index (Card Grid) */}
      {section === 'stability' && (
        <div className="space-y-4">
          <div className="min-card p-5">
            <h3 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
              {t('analytics.stability')}
            </h3>
            <p className="text-xs text-[var(--ink-secondary)] mt-0.5">
              Показує, наскільки рівномірно та узгоджено із загальною таблицею голосує кожне журі (0–100).
            </p>
          </div>

          {!scoresVisible ? (
            <div className="min-card p-8 text-center text-sm text-[var(--ink-secondary)]">
              Індекс стабільності стане доступним, коли відкриються голоси журі.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {stability
                .filter((s) => s.submitted)
                .sort((a, b) => b.stabilityIndex - a.stabilityIndex)
                .map((row) => (
                  <article key={row.country.id} className="min-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CountryFlag code={row.country.code} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[var(--ink)] truncate">
                            {row.country.nameUk}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                            Збіг: {row.alignmentPct}% · Рівномірність: {row.entropy}%
                          </div>
                        </div>
                      </div>
                      <div className="text-xl font-black text-[var(--accent)] font-tabular shrink-0">
                        {row.stabilityIndex}
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent)] transition-all duration-500"
                        style={{ width: `${row.stabilityIndex}%` }}
                      />
                    </div>
                  </article>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
