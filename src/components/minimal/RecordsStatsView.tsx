import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Crown,
  Download,
  Flame,
  ListOrdered,
  Medal,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { exportRecordsToPng } from '../../lib/exportVotingMatrixPng';
import { deleteHallRecord, saveHallRecord } from '../../lib/firestoreService';
import { FirestoreArchive, HallRecord, HallRecordTone } from '../../lib/firestoreTypes';
import { normalizeIsoAlpha2 } from '../../lib/countryIsoMap';
import { compareSeasons } from '../../lib/seasonOrder';
import { COUNTRY_LOOKUP, resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { ArchiveSeasonEditorModal } from './ArchiveSeasonEditorModal';

type SortCol = 'points' | 'wins' | 'podiums' | 'appearances' | 'avg' | 'streak';
type RecordsSubTab = 'hub' | 'highlights' | 'standings' | 'analytics';
type AnalyticsMetric = 'points' | 'avg' | 'wins' | 'podiums';

interface CountryRecordRow {
  code: string;
  nameUk: string;
  appearances: number;
  wins: number;
  podiums: number;
  top5: number;
  totalPoints: number;
  avgPoints: number;
  bestRank: number;
  bestPoints: number;
  bestSeasonTitle: string;
  streak: number;
}

interface HighlightCardData {
  id: string;
  title: string;
  countryCode: string;
  countryNameUk: string;
  value: string;
  subtitle: string;
  tone: HallRecordTone;
  isOverride: boolean;
  isCustom: boolean;
  order: number;
  isPublic: boolean;
}

interface RecordsStatsViewProps {
  onBack?: () => void;
  onOpenHallOfFame?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const BUILTIN_IDS = new Set(['rec_wins', 'rec_points', 'rec_single', 'rec_streak']);

const TONE_TEXT_CLASS: Record<HallRecordTone, string> = {
  gold: 'text-[var(--gold)]',
  accent: 'text-[var(--accent)]',
  ok: 'text-[var(--ok)]',
  warn: 'text-[var(--warn)]',
};

function renderToneIcon(id: string, tone: HallRecordTone) {
  if (id === 'rec_points') return <TrendingUp className="w-4 h-4" />;
  if (id === 'rec_single') return <Award className="w-4 h-4" />;
  if (id === 'rec_streak') return <Flame className="w-4 h-4" />;
  if (tone === 'accent') return <TrendingUp className="w-4 h-4" />;
  if (tone === 'ok') return <Award className="w-4 h-4" />;
  if (tone === 'warn') return <Flame className="w-4 h-4" />;
  return <Trophy className="w-4 h-4" />;
}

interface RecordFormState {
  id?: string;
  title: string;
  countryCode: string;
  countryNameUk: string;
  value: string;
  subtitle: string;
  tone: HallRecordTone;
  order: number;
  public: boolean;
  isBuiltin: boolean;
  isOverride: boolean;
}

export function RecordsStatsView({ onBack, onOpenHallOfFame, notify }: RecordsStatsViewProps) {
  const { isAdmin, archives, countries, hallRecords } = useFirebase();
  const [subTab, setSubTab] = useState<RecordsSubTab>('hub');
  const [sortBy, setSortBy] = useState<SortCol>('points');
  const [analyticsMetric, setAnalyticsMetric] = useState<AnalyticsMetric>('points');
  const [selectedChartCode, setSelectedChartCode] = useState<string | null>(null);
  const [recordForm, setRecordForm] = useState<RecordFormState | null>(null);
  const [savingRecord, setSavingRecord] = useState(false);
  const [editingArchive, setEditingArchive] = useState<FirestoreArchive | null>(null);
  const [creatingArchive, setCreatingArchive] = useState(false);
  const [countryPickerCode, setCountryPickerCode] = useState<string | null>(null);

  useEffect(() => {
    if (!recordForm && !countryPickerCode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (recordForm) setRecordForm(null);
        else if (countryPickerCode) setCountryPickerCode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [recordForm, countryPickerCode]);

  const analytics = useMemo(() => {
    const map = new Map<
      string,
      {
        code: string;
        nameUk: string;
        appearances: number;
        wins: number;
        podiums: number;
        top5: number;
        totalPoints: number;
        bestRank: number;
        bestPoints: number;
        bestSeasonTitle: string;
        seasonIndexes: Set<number>;
      }
    >();

    // Chronological order of archived editions (1 -> 9) to compute real consecutive streaks
    const orderedArchives = [...archives].sort((a, b) =>
      compareSeasons(
        { sortOrder: a.sortOrder, title: a.title, year: a.contestYear, archivedAt: a.archivedAt },
        { sortOrder: b.sortOrder, title: b.title, year: b.contestYear, archivedAt: b.archivedAt }
      )
    );

    interface SingleScoreRecord {
      code: string;
      nameUk: string;
      artist: string;
      songTitle: string;
      points: number;
      title: string;
    }

    let highestSingleScore: SingleScoreRecord | null = null;

    for (let idx = 0; idx < orderedArchives.length; idx++) {
      const arch = orderedArchives[idx];
      for (const s of arch.standings) {
        const resolved = resolveCountryEntry({ code: s.code, nameUk: s.nameUk, nameEn: s.nameEn });
        const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(s.code);
        const displayUk = resolved.code !== 'XX' ? resolved.uk : (s.nameUk || code);
        let entry = map.get(code);
        if (!entry) {
          entry = {
            code,
            nameUk: displayUk,
            appearances: 0,
            wins: 0,
            podiums: 0,
            top5: 0,
            totalPoints: 0,
            bestRank: s.rank,
            bestPoints: s.totalPoints,
            bestSeasonTitle: arch.title,
            seasonIndexes: new Set(),
          };
          map.set(code, entry);
        } else if (resolved.code !== 'XX') {
          entry.nameUk = resolved.uk;
        }
        entry.appearances += 1;
        entry.totalPoints += s.totalPoints;
        if (s.rank === 1) entry.wins += 1;
        if (s.rank <= 3) entry.podiums += 1;
        if (s.rank <= 5) entry.top5 += 1;
        if (s.rank < entry.bestRank) entry.bestRank = s.rank;
        if (s.totalPoints > entry.bestPoints) {
          entry.bestPoints = s.totalPoints;
          entry.bestSeasonTitle = arch.title;
        }
        entry.seasonIndexes.add(idx);

        if (!highestSingleScore || s.totalPoints > highestSingleScore.points) {
          highestSingleScore = {
            code,
            nameUk: displayUk,
            artist: s.artist,
            songTitle: s.songTitle,
            points: s.totalPoints,
            title: arch.title,
          };
        }
      }
    }

    const rows: CountryRecordRow[] = Array.from(map.values()).map((e) => {
      const sortedIdx = Array.from(e.seasonIndexes).sort((a, b) => a - b);
      let maxStreak = 0;
      let curStreak = 0;
      let prev = -2;
      for (const si of sortedIdx) {
        if (si === prev + 1) curStreak += 1;
        else curStreak = 1;
        if (curStreak > maxStreak) maxStreak = curStreak;
        prev = si;
      }
      return {
        code: e.code,
        nameUk: e.nameUk,
        appearances: e.appearances,
        wins: e.wins,
        podiums: e.podiums,
        top5: e.top5,
        totalPoints: e.totalPoints,
        avgPoints: e.appearances > 0 ? Math.round(e.totalPoints / e.appearances) : 0,
        bestRank: e.bestRank,
        bestPoints: e.bestPoints,
        bestSeasonTitle: e.bestSeasonTitle,
        streak: maxStreak,
      };
    });

    const mostWins = [...rows].sort((a, b) => b.wins - a.wins || b.totalPoints - a.totalPoints)[0] || null;
    const mostPoints = [...rows].sort((a, b) => b.totalPoints - a.totalPoints)[0] || null;
    const mostAppearances = [...rows].sort((a, b) => b.appearances - a.appearances || b.totalPoints - a.totalPoints)[0] || null;
    const longestStreak = [...rows].sort((a, b) => b.streak - a.streak || b.appearances - a.appearances)[0] || null;

    return {
      rows,
      orderedArchives,
      mostWins,
      mostPoints,
      mostAppearances,
      longestStreak,
      highestSingleScore,
    };
  }, [archives]);

  const sortedRows = useMemo(() => {
    return [...analytics.rows].sort((a, b) => {
      if (sortBy === 'wins') return b.wins - a.wins || b.totalPoints - a.totalPoints;
      if (sortBy === 'podiums') return b.podiums - a.podiums || b.totalPoints - a.totalPoints;
      if (sortBy === 'appearances') return b.appearances - a.appearances || b.totalPoints - a.totalPoints;
      if (sortBy === 'avg') return b.avgPoints - a.avgPoints || b.totalPoints - a.totalPoints;
      if (sortBy === 'streak') return b.streak - a.streak || b.appearances - a.appearances;
      return b.totalPoints - a.totalPoints || b.wins - a.wins;
    });
  }, [analytics.rows, sortBy]);

  // Merge automatic built-in highlight cards with admin Firestore overrides & custom records
  const highlightCards = useMemo<HighlightCardData[]>(() => {
    const byId = new Map<string, HallRecord>();
    for (const rec of hallRecords) {
      byId.set(rec.id, rec);
    }

    const buildCard = (
      id: string,
      order: number,
      title: string,
      tone: HallRecordTone,
      auto: {
        countryCode: string;
        countryNameUk: string;
        value: string;
        subtitle: string;
      } | null
    ): HighlightCardData | null => {
      const ov = byId.get(id);
      if (ov) {
        return {
          id,
          title: ov.title,
          countryCode: ov.countryCode,
          countryNameUk: ov.countryNameUk,
          value: ov.value,
          subtitle: ov.subtitle,
          tone: ov.tone,
          isOverride: true,
          isCustom: false,
          order: ov.order,
          isPublic: ov.public,
        };
      }
      if (!auto) return null;
      return {
        id,
        title,
        countryCode: auto.countryCode,
        countryNameUk: auto.countryNameUk,
        value: auto.value,
        subtitle: auto.subtitle,
        tone,
        isOverride: false,
        isCustom: false,
        order,
        isPublic: true,
      };
    };

    const builtins = [
      buildCard(
        'rec_wins',
        1,
        'Найбільше перемог',
        'gold',
        analytics.mostWins
          ? {
              countryCode: analytics.mostWins.code,
              countryNameUk: analytics.mostWins.nameUk,
              value: analytics.mostWins.nameUk,
              subtitle: `Перемог: ${analytics.mostWins.wins} · Топ-3: ${analytics.mostWins.podiums}`,
            }
          : null
      ),
      buildCard(
        'rec_points',
        2,
        'Найбільше балів',
        'accent',
        analytics.mostPoints
          ? {
              countryCode: analytics.mostPoints.code,
              countryNameUk: analytics.mostPoints.nameUk,
              value: analytics.mostPoints.nameUk,
              subtitle: `Разом: ${analytics.mostPoints.totalPoints} · Сер.: ${analytics.mostPoints.avgPoints}`,
            }
          : null
      ),
      buildCard(
        'rec_single',
        3,
        'Рекорд за сезон',
        'ok',
        analytics.highestSingleScore
          ? {
              countryCode: analytics.highestSingleScore.code,
              countryNameUk: analytics.highestSingleScore.nameUk,
              value: `${analytics.highestSingleScore.points} балів`,
              subtitle: `${analytics.highestSingleScore.artist} · ${analytics.highestSingleScore.title}`,
            }
          : null
      ),
      buildCard(
        'rec_streak',
        4,
        'Найдовша серія',
        'warn',
        analytics.longestStreak
          ? {
              countryCode: analytics.longestStreak.code,
              countryNameUk: analytics.longestStreak.nameUk,
              value: analytics.longestStreak.nameUk,
              subtitle: `Серія: ${analytics.longestStreak.streak} поспіль · Усього: ${analytics.longestStreak.appearances}`,
            }
          : null
      ),
    ].filter((c): c is HighlightCardData => Boolean(c));

    const customs: HighlightCardData[] = hallRecords
      .filter((r) => !BUILTIN_IDS.has(r.id))
      .map((r) => ({
        id: r.id,
        title: r.title,
        countryCode: r.countryCode,
        countryNameUk: r.countryNameUk,
        value: r.value,
        subtitle: r.subtitle,
        tone: r.tone,
        isOverride: false,
        isCustom: true,
        order: r.order,
        isPublic: r.public,
      }));

    return [...builtins, ...customs]
      .filter((c) => isAdmin || c.isPublic)
      .sort((a, b) => a.order - b.order);
  }, [analytics, hallRecords, isAdmin]);

  const openEditCard = (card: HighlightCardData) => {
    setRecordForm({
      id: card.id,
      title: card.title,
      countryCode: card.countryCode,
      countryNameUk: card.countryNameUk,
      value: card.value,
      subtitle: card.subtitle,
      tone: card.tone,
      order: card.order,
      public: card.isPublic,
      isBuiltin: BUILTIN_IDS.has(card.id),
      isOverride: card.isOverride,
    });
  };

  const openNewRecord = () => {
    setRecordForm({
      title: '',
      countryCode: 'UA',
      countryNameUk: 'Україна',
      value: '',
      subtitle: '',
      tone: 'gold',
      order: highlightCards.length + 1,
      public: true,
      isBuiltin: false,
      isOverride: false,
    });
  };

  const handleSaveRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!recordForm) return;
    if (!recordForm.title.trim() || !recordForm.value.trim()) {
      notify('validation', 'Заповніть поля', 'Вкажіть назву рекорду та головне значення.');
      return;
    }
    setSavingRecord(true);
    try {
      await saveHallRecord({
        id: recordForm.id,
        title: recordForm.title.trim(),
        value: recordForm.value.trim(),
        subtitle: recordForm.subtitle.trim(),
        countryCode: recordForm.countryCode.trim().toUpperCase(),
        countryNameUk: recordForm.countryNameUk.trim(),
        tone: recordForm.tone,
        order: recordForm.order,
        public: recordForm.public,
      });
      notify(
        'success',
        'Рекорд збережено',
        recordForm.isBuiltin
          ? 'Основний рекорд оновлено вручну (завжди можна скинути до авто).'
          : 'Новий рекорд додано на сторінку.'
      );
      setRecordForm(null);
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setSavingRecord(false);
    }
  };

  const handleDeleteRecord = async (id: string, isBuiltin: boolean) => {
    try {
      await deleteHallRecord(id);
      notify(
        'success',
        isBuiltin ? 'Скинуто до авто' : 'Рекорд видалено',
        isBuiltin
          ? 'Тепер цей рекорд знову рахується автоматично з архіву.'
          : 'Запис видалено зі сторінки рекордів.'
      );
      setRecordForm(null);
    } catch (err) {
      notify('error', 'Помилка', err instanceof Error ? err.message : 'Не вдалося оновити рекорд.');
    }
  };

  const matchingArchivesForCountry = useMemo(() => {
    if (!countryPickerCode) return [];
    const target = normalizeIsoAlpha2(countryPickerCode);
    return archives.filter((arch) =>
      arch.standings.some((s) => {
        const resolved = resolveCountryEntry({ code: s.code, nameUk: s.nameUk, nameEn: s.nameEn });
        const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(s.code);
        return code === target;
      })
    );
  }, [archives, countryPickerCode]);

  const pickerCountryName = useMemo(() => {
    if (!countryPickerCode) return '';
    return analytics.rows.find((r) => r.code === countryPickerCode)?.nameUk || countryPickerCode;
  }, [analytics.rows, countryPickerCode]);

  const chartRows = useMemo(() => {
    const list = [...analytics.rows].sort((a, b) => {
      if (analyticsMetric === 'avg') return b.avgPoints - a.avgPoints || b.totalPoints - a.totalPoints;
      if (analyticsMetric === 'wins') return b.wins - a.wins || b.totalPoints - a.totalPoints;
      if (analyticsMetric === 'podiums') return b.podiums - a.podiums || b.totalPoints - a.totalPoints;
      return b.totalPoints - a.totalPoints || b.wins - a.wins;
    });
    return list.slice(0, 14);
  }, [analytics.rows, analyticsMetric]);

  const metricVal = (r: CountryRecordRow) => {
    if (analyticsMetric === 'avg') return r.avgPoints;
    if (analyticsMetric === 'wins') return r.wins;
    if (analyticsMetric === 'podiums') return r.podiums;
    return r.totalPoints;
  };

  const chartMax = useMemo(
    () => chartRows.reduce((m, r) => Math.max(m, metricVal(r)), 1),
    [chartRows, analyticsMetric]
  );

  const chartAvg = useMemo(() => {
    if (chartRows.length === 0) return 0;
    const sum = chartRows.reduce((acc, r) => acc + metricVal(r), 0);
    return Math.round((sum / chartRows.length) * 10) / 10;
  }, [chartRows, analyticsMetric]);

  const avgChartPct = chartMax > 0 ? Math.min(100, Math.round((chartAvg / chartMax) * 100)) : 0;

  const totalAllTimePoints = useMemo(
    () => analytics.rows.reduce((sum, r) => sum + r.totalPoints, 0),
    [analytics.rows]
  );

  const hubMeta: Record<Exclude<RecordsSubTab, 'hub'>, { title: string; description: string }> = {
    highlights: {
      title: 'Головні рекорди',
      description: 'Ключові досягнення за всю історію: найбільше перемог, балів, рекорд одного сезону та серії фіналів.',
    },
    standings: {
      title: 'Загальний рейтинг країн',
      description: 'Повна порівняльна таблиця усіх країн в архіві з сортуванням та експортом у PNG.',
    },
    analytics: {
      title: 'Аналітика та діаграми',
      description: 'Графіки лідерів за сумою балів, середніми показниками, перемогами та подіумами.',
    },
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="border-b border-[var(--border)] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="flex items-start gap-3">
          {(subTab !== 'hub' || onBack) && (
            <button
              type="button"
              onClick={() => {
                if (subTab !== 'hub') {
                  setSubTab('hub');
                } else {
                  onBack?.();
                }
              }}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer mt-0.5"
              aria-label={subTab !== 'hub' ? 'Усі розділи рекордів' : 'На головну'}
              title={subTab !== 'hub' ? 'Усі розділи рекордів' : 'На головну'}
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
            </button>
          )}
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
              {subTab === 'standings' ? (
                <Medal className="w-7 h-7 text-[var(--accent)] shrink-0" />
              ) : subTab === 'analytics' ? (
                <BarChart3 className="w-7 h-7 text-[var(--accent)] shrink-0" />
              ) : (
                <Trophy className="w-7 h-7 text-[var(--gold)] shrink-0" />
              )}
              <span>{subTab === 'hub' ? 'Рекорди й статистика' : hubMeta[subTab].title}</span>
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
              {subTab === 'hub'
                ? 'Обери розділ статистики, загальний рейтинг країн або інтерактивні діаграми у вигляді карток.'
                : hubMeta[subTab].description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-xs font-tabular text-[var(--ink-muted)] mr-1">
            Сезонів в архіві: <strong className="text-[var(--ink)]">{archives.length}</strong> · Поточних країн:{' '}
            <strong className="text-[var(--ink)]">{countries.length}</strong>
          </div>
          {isAdmin && subTab === 'highlights' && (
            <button
              type="button"
              onClick={openNewRecord}
              className="min-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Додати рекорд</span>
            </button>
          )}
          {isAdmin && subTab === 'standings' && (
            <button
              type="button"
              onClick={() => {
                if (archives.length > 0) {
                  setEditingArchive(archives[0]);
                } else {
                  setCreatingArchive(true);
                }
              }}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer"
            >
              <ListOrdered className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{archives.length > 0 ? 'Редагувати результати' : 'Додати сезон'}</span>
            </button>
          )}
        </div>
      </div>

      {/* HUB CARD GRID (matches InteractiveExtrasView) */}
      {subTab === 'hub' && (
        <ScrollReveal>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setSubTab('highlights')}
              className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <Trophy className="w-5 h-5 text-[var(--gold)]" />
                <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
              </div>
              <div className="font-display text-base font-extrabold text-[var(--ink)]">
                Головні рекорди
              </div>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                Найбільше перемог, абсолютні лідери за балами, рекорд одного сезону та найдовші серії виступів.
              </p>
              <div className="pt-1 text-[11px] font-tabular font-semibold text-[var(--accent)]">
                Карток рекордів: {highlightCards.length}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('standings')}
              className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <Medal className="w-5 h-5 text-[var(--accent)]" />
                <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
              </div>
              <div className="font-display text-base font-extrabold text-[var(--ink)]">
                Загальний рейтинг країн
              </div>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                Повна зведена таблиця всіх країн в архіві з перемогами, Топ-3, серіями та експортом PNG.
              </p>
              <div className="pt-1 text-[11px] font-tabular font-semibold text-[var(--accent)]">
                Країн у рейтингу: {analytics.rows.length}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubTab('analytics')}
              className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <BarChart3 className="w-5 h-5 text-[var(--accent)]" />
                <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
              </div>
              <div className="font-display text-base font-extrabold text-[var(--ink)]">
                Аналітика та діаграми
              </div>
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                Візуальні діаграми та картки ефективності: бали, середні результати, перемоги й подіуми.
              </p>
              <div className="pt-1 text-[11px] font-tabular font-semibold text-[var(--accent)]">
                Сезонів в архіві: {archives.length}
              </div>
            </button>

            {onOpenHallOfFame && (
              <button
                type="button"
                onClick={onOpenHallOfFame}
                className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <Crown className="w-5 h-5 text-[var(--gold)]" />
                  <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
                </div>
                <div className="font-display text-base font-extrabold text-[var(--ink)]">
                  Зала слави
                </div>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                  Чемпіони кожного сезону STAR VISION з переможними піснями, балами та картками тріумфів.
                </p>
                <div className="pt-1 text-[11px] font-tabular font-semibold text-[var(--gold)]">
                  Усі переможці конкурсу
                </div>
              </button>
            )}
          </section>
        </ScrollReveal>
      )}

      {/* SUBTAB 1: HIGHLIGHTS */}
      {subTab === 'highlights' && (
        highlightCards.length === 0 ? (
          <div className="min-card p-8 text-center space-y-3">
            <Trophy className="w-8 h-8 text-[var(--ink-muted)] mx-auto" />
            <div className="text-base font-bold text-[var(--ink)]">Рекордів ще немає</div>
            <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
              Додайте архівні сезони або створіть власний рекорд у панелі адміністратора.
            </p>
          </div>
        ) : (
          <ScrollReveal>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {highlightCards.map((card) => (
                <div key={card.id} className="min-card sv-glass-hover p-5 space-y-2 relative group">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider ${TONE_TEXT_CLASS[card.tone]}`}
                    >
                      {renderToneIcon(card.id, card.tone)}
                      <span className="line-clamp-1">{card.title}</span>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditCard(card)}
                          className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
                          title="Редагувати рекорд"
                          aria-label={`Редагувати ${card.title}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {(card.isOverride || card.isCustom) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRecord(card.id, !card.isCustom)}
                            className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-muted)] cursor-pointer"
                            title={card.isOverride ? 'Скинути до авто-підрахунку' : 'Видалити рекорд'}
                            aria-label={card.isOverride ? 'Скинути до авто' : 'Видалити рекорд'}
                          >
                            {card.isOverride ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {card.countryCode && <CountryFlag code={card.countryCode} size="md" />}
                    <span className="font-display text-lg font-black text-[var(--ink)] font-tabular truncate">
                      {card.value}
                    </span>
                  </div>

                  <div className="text-xs text-[var(--ink-muted)] truncate flex items-center justify-between gap-2">
                    <span className="truncate">{card.subtitle || '—'}</span>
                    {isAdmin && card.isOverride && (
                      <span className="text-[10px] font-semibold text-[var(--accent)] shrink-0">
                        вручну
                      </span>
                    )}
                    {isAdmin && !card.isPublic && (
                      <span className="text-[10px] font-semibold text-[var(--warn)] shrink-0">
                        приховано
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        )
      )}

      {/* SUBTAB 2: ALL-TIME STANDINGS */}
      {subTab === 'standings' && (
        analytics.rows.length === 0 ? (
          <div className="min-card p-8 text-center space-y-3">
            <Trophy className="w-8 h-8 text-[var(--ink-muted)] mx-auto" />
            <div className="text-base font-bold text-[var(--ink)]">
              Архів сезонів ще порожній
            </div>
            <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto leading-relaxed">
              Завантажте експорт Telegram-каналу <code className="font-mono">result.json</code> у розділі «Адмін → Telegram і сезони» або створіть сезон вручну — тут миттєво з’явиться статистика країн.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setCreatingArchive(true)}
                className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Додати перший сезон вручну</span>
              </button>
            )}
          </div>
        ) : (
          <ScrollReveal>
            {/* Quick admin season bar */}
            {isAdmin && archives.length > 0 && (
              <div className="min-card p-3.5 mb-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[var(--ink-secondary)] mr-1">
                  Змінити результати сезону:
                </span>
                {archives.map((arch) => (
                  <button
                    key={arch.id}
                    type="button"
                    onClick={() => setEditingArchive(arch)}
                    className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                  >
                    <Pencil className="w-3 h-3 text-[var(--accent)]" />
                    <span>{arch.title}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCreatingArchive(true)}
                  className="min-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs cursor-pointer ml-auto"
                >
                  <Plus className="w-3 h-3" />
                  <span>Новий сезон</span>
                </button>
              </div>
            )}

            {/* All-time Country Comparison Table */}
            <div className="min-card overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <Medal className="w-4 h-4 text-[var(--accent)]" />
                  <span>Загальний рейтинг країн ({sortedRows.length})</span>
                </h2>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {(
                    [
                      ['points', 'Бали'],
                      ['wins', 'Перемоги'],
                      ['podiums', 'Топ-3'],
                      ['appearances', 'Участі'],
                      ['avg', 'Середній'],
                      ['streak', 'Серія'],
                    ] as Array<[SortCol, string]>
                  ).map(([col, label]) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSortBy(col)}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                        sortBy === col
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const file = await exportRecordsToPng({
                          title: 'STAR VISION · Загальний рейтинг країн',
                          subtitle: `Усі сезони в архіві · Країн: ${sortedRows.length}`,
                          rows: sortedRows.map((r, i) => ({
                            rank: i + 1,
                            code: r.code,
                            nameUk: r.nameUk,
                            appearances: r.appearances,
                            wins: r.wins,
                            podiums: r.podiums,
                            bestRank: r.bestRank,
                            streak: r.streak,
                            avgPoints: r.avgPoints,
                            totalPoints: r.totalPoints,
                          })),
                        });
                        notify('success', 'PNG збережено', `Файл ${file} завантажено.`);
                      } catch (err) {
                        notify(
                          'error',
                          'Помилка експорту',
                          err instanceof Error ? err.message : 'Не вдалося зберегти PNG.'
                        );
                      }
                    }}
                    className="min-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs cursor-pointer whitespace-nowrap shrink-0"
                    title="Завантажити таблицю рекордів як PNG"
                  >
                    <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>PNG</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto min-scroll">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)] font-bold">
                      <th className="py-3 px-4 w-10">#</th>
                      <th className="py-3 px-4">Країна</th>
                      <th className="py-3 px-3 text-right">Участі</th>
                      <th className="py-3 px-3 text-right">Перемоги</th>
                      <th className="py-3 px-3 text-right">Топ-3</th>
                      <th className="py-3 px-3 text-right">Найкр.</th>
                      <th className="py-3 px-3 text-right">Серія</th>
                      <th className="py-3 px-3 text-right">Серед.</th>
                      <th className="py-3 px-4 text-right">Усього балів</th>
                      {isAdmin && <th className="py-3 px-3 w-10" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {sortedRows.map((row, idx) => (
                      <tr key={row.code} className="hover:bg-[var(--surface-hover)] transition-colors">
                        <td className="py-3 px-4 font-tabular font-bold text-[var(--ink-muted)]">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <CountryFlag code={row.code} size="sm" />
                            <span className="font-bold text-[var(--ink)]">{row.nameUk}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-tabular font-semibold text-[var(--ink-secondary)]">
                          {row.appearances}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular font-black text-[var(--gold)]">
                          {row.wins}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular font-semibold text-[var(--ink-secondary)]">
                          {row.podiums}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular text-[var(--ink-secondary)]">
                          #{row.bestRank}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular text-[var(--warn)] font-bold">
                          {row.streak}
                        </td>
                        <td className="py-3 px-3 text-right font-tabular text-[var(--ink-secondary)]">
                          {row.avgPoints}
                        </td>
                        <td className="py-3 px-4 text-right font-tabular text-sm font-black text-[var(--ink)]">
                          {row.totalPoints}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => setCountryPickerCode(row.code)}
                              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer"
                              title={`Змінити результати країни ${row.nameUk}`}
                              aria-label={`Змінити результати ${row.nameUk}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </ScrollReveal>
        )
      )}

      {/* SUBTAB 3: ANALYTICS & CHARTS */}
      {subTab === 'analytics' && (
        analytics.rows.length === 0 ? (
          <div className="min-card p-8 text-center space-y-3">
            <BarChart3 className="w-8 h-8 text-[var(--ink-muted)] mx-auto" />
            <div className="text-base font-bold text-[var(--ink)]">Дані для аналітики ще порожні</div>
            <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
              Додайте архівні сезони, щоб переглянути графіки та порівняння країн.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <ScrollReveal>
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="min-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
                    <Medal className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Країн в архіві</span>
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold font-tabular text-[var(--ink)]">
                    {analytics.rows.length}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                    Сезонів: {archives.length}
                  </div>
                </div>

                <div className="min-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
                    <TrendingUp className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Усього балів</span>
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold font-tabular text-[var(--ink)]">
                    {totalAllTimePoints}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                    Середній по країнах: {analytics.rows.length > 0 ? Math.round(totalAllTimePoints / analytics.rows.length) : 0}
                  </div>
                </div>

                <div className="min-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
                    <Award className="w-3.5 h-3.5 text-[var(--gold)]" />
                    <span>Лідер за балами</span>
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-extrabold text-[var(--gold)] truncate">
                    {analytics.mostPoints ? analytics.mostPoints.nameUk : '—'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                    {analytics.mostPoints ? `${analytics.mostPoints.totalPoints} б. (${analytics.mostPoints.appearances} уч.)` : '—'}
                  </div>
                </div>

                <div className="min-card p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-muted)] uppercase tracking-wider">
                    <Trophy className="w-3.5 h-3.5 text-[var(--ok)]" />
                    <span>Лідер за перемогами</span>
                  </div>
                  <div className="font-display text-xl sm:text-2xl font-extrabold text-[var(--ok)] truncate">
                    {analytics.mostWins ? analytics.mostWins.nameUk : '—'}
                  </div>
                  <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                    {analytics.mostWins ? `Перемог: ${analytics.mostWins.wins} · Топ-3: ${analytics.mostWins.podiums}` : '—'}
                  </div>
                </div>
              </section>
            </ScrollReveal>

            <ScrollReveal>
              <section className="min-card p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink)]">
                      Діаграма лідерів (Топ-14)
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Пунктир показує середнє значення ({chartAvg}). Натисніть на стовпчик, щоб виділити країну.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1 self-start sm:self-center">
                    {(
                      [
                        { id: 'points', label: 'Бали' },
                        { id: 'avg', label: 'Середній' },
                        { id: 'wins', label: 'Перемоги' },
                        { id: 'podiums', label: 'Топ-3' },
                      ] as Array<{ id: AnalyticsMetric; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setAnalyticsMetric(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                          analyticsMetric === opt.id
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto pb-2 min-scroll">
                  <div
                    className="relative h-56 flex items-end gap-2 sm:gap-3 pt-8 px-1 border-b border-[var(--border)]"
                    style={{ minWidth: `${Math.max(360, chartRows.length * 52)}px` }}
                  >
                    {chartAvg > 0 && (
                      <div
                        className="absolute left-0 right-0 border-t border-dashed border-[var(--ink-muted)]/55 pointer-events-none z-10"
                        style={{ bottom: `calc(${avgChartPct}% * 0.82)` }}
                      >
                        <span className="absolute right-0 -top-4 text-[10px] font-tabular font-semibold text-[var(--ink-muted)] bg-[var(--surface)]/80 px-1 rounded">
                          сер. {chartAvg}
                        </span>
                      </div>
                    )}

                    {chartRows.map((row, idx) => {
                      const val = metricVal(row);
                      const heightPct = chartMax > 0 ? Math.max(4, Math.round((val / chartMax) * 82)) : 4;
                      const isSelected = selectedChartCode === row.code;
                      const isLeader = idx === 0 && val > 0;
                      return (
                        <button
                          key={row.code}
                          type="button"
                          onClick={() => setSelectedChartCode(isSelected ? null : row.code)}
                          className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer focus:outline-none min-w-[40px]"
                          title={`${row.nameUk}: ${val}`}
                        >
                          <span
                            className={`text-xs font-tabular font-bold mb-1 transition-transform group-hover:scale-110 ${
                              isLeader ? 'text-[var(--gold)]' : 'text-[var(--ink)]'
                            }`}
                          >
                            {val}
                          </span>
                          <div
                            className={`w-full max-w-[42px] rounded-t-xl transition-all duration-300 relative ${
                              isLeader
                                ? 'bg-[var(--gold)]/85 ring-2 ring-[var(--gold)]/55'
                                : 'bg-[var(--accent)]/80 hover:bg-[var(--accent)]'
                            } ${isSelected ? 'ring-2 ring-[var(--ink)] brightness-110' : ''}`}
                            style={{ height: `${val > 0 ? heightPct : 2}%` }}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="flex items-start gap-2 sm:gap-3 pt-2 px-1"
                    style={{ minWidth: `${Math.max(360, chartRows.length * 52)}px` }}
                  >
                    {chartRows.map((row) => {
                      const isSelected = selectedChartCode === row.code;
                      return (
                        <div
                          key={row.code}
                          className={`flex-1 text-center min-w-[40px] flex flex-col items-center gap-1 transition-colors ${
                            isSelected ? 'text-[var(--accent)] font-bold' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          <CountryFlag code={row.code} size="sm" />
                          <span className="text-[10px] font-tabular font-semibold truncate">{row.code}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </ScrollReveal>

            <ScrollReveal>
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {chartRows.map((row, idx) => {
                  const val = metricVal(row);
                  const pct = chartMax > 0 ? Math.min(100, Math.round((val / chartMax) * 100)) : 0;
                  const isSelected = selectedChartCode === row.code;
                  return (
                    <div
                      key={row.code}
                      onClick={() => setSelectedChartCode(isSelected ? null : row.code)}
                      className={`min-card sv-glass-hover p-5 space-y-3 cursor-pointer ${
                        isSelected ? 'ring-2 ring-[var(--accent)]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="font-tabular text-xs font-black text-[var(--ink-muted)]">
                            #{idx + 1}
                          </span>
                          <CountryFlag code={row.code} size="md" />
                          <span className="font-display text-sm font-extrabold text-[var(--ink)] truncate">
                            {row.nameUk}
                          </span>
                        </div>
                        <span
                          className={`font-tabular text-lg font-black ${
                            idx === 0 ? 'text-[var(--gold)]' : 'text-[var(--accent)]'
                          }`}
                        >
                          {val}
                        </span>
                      </div>

                      <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            idx === 0 ? 'bg-[var(--gold)]' : 'bg-[var(--accent)]'
                          }`}
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[11px] text-[var(--ink-muted)] font-tabular pt-1 border-t border-[var(--border)]/60">
                        <div>
                          Бали: <strong className="text-[var(--ink)]">{row.totalPoints}</strong>
                        </div>
                        <div>
                          Сер.: <strong className="text-[var(--ink)]">{row.avgPoints}</strong>
                        </div>
                        <div className="text-right">
                          Топ-1/3: <strong className="text-[var(--gold)]">{row.wins}</strong>/{row.podiums}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>
            </ScrollReveal>
          </div>
        )
      )}

      {/* Admin modal: Edit / Create Record */}
      {recordForm &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setRecordForm(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSaveRecord}
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-lg p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-lg font-bold text-[var(--ink)] flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-[var(--gold)]" />
                  <span>
                    {recordForm.id ? 'Редагувати рекорд' : 'Новий рекорд'}
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => setRecordForm(null)}
                  className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Назва рекорду *</span>
                  <input
                    required
                    maxLength={80}
                    value={recordForm.title}
                    onChange={(e) => setRecordForm({ ...recordForm, title: e.target.value })}
                    placeholder="напр. Найбільше перемог або Найкращий дебют"
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>

                <div className="grid grid-cols-3 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Код країни</span>
                    <div className="flex items-center gap-1.5">
                      {recordForm.countryCode && (
                        <CountryFlag code={recordForm.countryCode} size="sm" />
                      )}
                      <input
                        maxLength={4}
                        value={recordForm.countryCode}
                        onChange={(e) => {
                          const clean = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
                          const match = COUNTRY_LOOKUP.find((c) => c.code === clean);
                          setRecordForm({
                            ...recordForm,
                            countryCode: clean,
                            countryNameUk: match ? match.uk : recordForm.countryNameUk,
                          });
                        }}
                        placeholder="UA"
                        className="min-input w-full px-2.5 py-2 text-sm font-mono uppercase text-center"
                      />
                    </div>
                  </label>
                  <label className="block space-y-1 col-span-2">
                    <span className="font-semibold text-[var(--ink-secondary)]">Країна (необов’язково)</span>
                    <input
                      maxLength={60}
                      value={recordForm.countryNameUk}
                      onChange={(e) => setRecordForm({ ...recordForm, countryNameUk: e.target.value })}
                      placeholder="Україна"
                      className="min-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Головне значення *</span>
                  <input
                    required
                    maxLength={60}
                    value={recordForm.value}
                    onChange={(e) => setRecordForm({ ...recordForm, value: e.target.value })}
                    placeholder="напр. Україна або 284 бали"
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Підпис / деталі</span>
                  <input
                    maxLength={160}
                    value={recordForm.subtitle}
                    onChange={(e) => setRecordForm({ ...recordForm, subtitle: e.target.value })}
                    placeholder="напр. Перемог: 3 · Топ-3: 5"
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Колір акценту</span>
                    <select
                      value={recordForm.tone}
                      onChange={(e) =>
                        setRecordForm({ ...recordForm, tone: e.target.value as HallRecordTone })
                      }
                      className="min-input w-full px-3 py-2 text-sm"
                    >
                      <option value="gold">Золотий</option>
                      <option value="accent">Акцентний</option>
                      <option value="ok">Зелений</option>
                      <option value="warn">Бурштиновий</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Порядок</span>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={recordForm.order}
                      onChange={(e) =>
                        setRecordForm({ ...recordForm, order: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })
                      }
                      className="min-input w-full px-3 py-2 text-sm font-tabular"
                    />
                  </label>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--ink)] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={recordForm.public}
                    onChange={(e) => setRecordForm({ ...recordForm, public: e.target.checked })}
                    className="accent-[var(--accent)] w-4 h-4"
                  />
                  <span>Показувати рекорд усім учасникам</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                <div>
                  {recordForm.id && (recordForm.isOverride || !recordForm.isBuiltin) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteRecord(recordForm.id!, recordForm.isBuiltin)}
                      className="min-btn-danger inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                    >
                      {recordForm.isBuiltin ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Скинути до авто</span>
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Видалити</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRecordForm(null)}
                    className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                  >
                    Скасувати
                  </button>
                  <button
                    type="submit"
                    disabled={savingRecord}
                    className="min-btn-primary px-5 py-2 text-xs cursor-pointer"
                  >
                    {savingRecord ? 'Збереження...' : 'Зберегти'}
                  </button>
                </div>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Admin modal: Pick which archived season of a country to edit */}
      {countryPickerCode &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[105] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setCountryPickerCode(null)}
            role="dialog"
            aria-modal="true"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-md p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2 font-display text-base font-bold text-[var(--ink)]">
                  <CountryFlag code={countryPickerCode} size="sm" />
                  <span>Результати: {pickerCountryName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCountryPickerCode(null)}
                  className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto min-scroll">
                {matchingArchivesForCountry.map((arch) => {
                  const row = arch.standings.find((s) => {
                    const resolved = resolveCountryEntry({ code: s.code, nameUk: s.nameUk, nameEn: s.nameEn });
                    const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(s.code);
                    return code === normalizeIsoAlpha2(countryPickerCode);
                  });
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => {
                        setCountryPickerCode(null);
                        setEditingArchive(arch);
                      }}
                      className="w-full text-left p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--ink)] truncate">
                          {arch.title}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] truncate">
                          {row ? `${row.artist} · ${row.songTitle}` : arch.contestYear}
                        </div>
                      </div>
                      {row && (
                        <div className="text-right font-tabular shrink-0">
                          <div className="text-xs font-bold text-[var(--accent)]">
                            #{row.rank} · {row.totalPoints} б.
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">Змінити</div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Archive Season Editor Modal (edit existing or create new) */}
      {editingArchive && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={editingArchive}
          onClose={() => setEditingArchive(null)}
          notify={notify}
        />
      )}
      {creatingArchive && isAdmin && (
        <ArchiveSeasonEditorModal
          archive={null}
          onClose={() => setCreatingArchive(false)}
          notify={notify}
        />
      )}
    </div>
  );
}
