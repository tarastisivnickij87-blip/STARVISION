import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  ListOrdered,
  Pencil,
  Plus,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { deleteScheduleEvent, saveScheduleEvent } from '../../lib/firestoreService';
import { ScheduleStatus } from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { ReactionWall } from './ReactionWall';

export type ExtrasSubTab = 'predict' | 'top5' | 'timeline' | 'duplicates' | 'random' | 'vibe';

interface InteractiveExtrasViewProps {
  initialSubTab?: ExtrasSubTab;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface UnifiedEntry {
  key: string;
  reactionKey: string;
  code: string;
  nameUk: string;
  artist: string;
  songTitle: string;
  seasonLabel: string;
  year: string;
  isCurrent: boolean;
  rank?: number;
  points?: number;
}

const TOP5_STORAGE_KEY = 'sv09_my_top5';
const PREDICT_STORAGE_KEY = 'sv09_my_top3';

function readStoredList(key: string, maxLen: number): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return Array(maxLen).fill('');
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return Array(maxLen).fill('');
    return Array.from({ length: maxLen }, (_, i) => (typeof arr[i] === 'string' ? arr[i] : ''));
  } catch {
    return Array(maxLen).fill('');
  }
}

function writeStoredList(key: string, list: string[]) {
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function renderShareCardPng(opts: {
  title: string;
  subtitle: string;
  contestName: string;
  items: Array<{ rank: number; code: string; country: string; artist: string; song: string }>;
  accent: string;
  bg: string;
  ink: string;
}): Promise<Blob | null> {
  const width = 1080;
  const height = opts.items.length > 3 ? 1240 : 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.resolve(null);

  // Rich gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0B1020');
  grad.addColorStop(0.55, '#141B33');
  grad.addColorStop(1, '#090D1A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Accent glow orbs
  const glowA = ctx.createRadialGradient(180, 180, 40, 180, 180, 520);
  glowA.addColorStop(0, `${opts.accent}66`);
  glowA.addColorStop(1, 'transparent');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, width, height);

  const glowB = ctx.createRadialGradient(width - 140, height - 180, 30, width - 140, height - 180, 480);
  glowB.addColorStop(0, '#3B82F644');
  glowB.addColorStop(1, 'transparent');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, width, height);

  // Glass border panel
  const pad = 64;
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  drawRoundRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 42);
  ctx.fill();
  ctx.stroke();

  // Brand label
  ctx.fillStyle = '#E2BD5D';
  ctx.font = '800 28px Montserrat, system-ui, sans-serif';
  ctx.fillText(opts.contestName.toUpperCase(), pad + 56, pad + 92);

  // Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px Unbounded, Montserrat, system-ui, sans-serif';
  ctx.fillText(opts.title, pad + 56, pad + 178);

  // Subtitle
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '600 26px Montserrat, system-ui, sans-serif';
  ctx.fillText(opts.subtitle, pad + 56, pad + 228);

  // Divider
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(pad + 56, pad + 264, width - pad * 2 - 112, 2);

  // Ranked rows
  const rowH = opts.items.length > 3 ? 136 : 168;
  const startY = pad + 312;
  opts.items.forEach((item, i) => {
    const y = startY + i * rowH;
    ctx.fillStyle = i === 0 ? 'rgba(226, 189, 93, 0.16)' : 'rgba(255,255,255,0.07)';
    ctx.strokeStyle = i === 0 ? 'rgba(226, 189, 93, 0.5)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    drawRoundRect(ctx, pad + 56, y, width - pad * 2 - 112, rowH - 22, 28);
    ctx.fill();
    ctx.stroke();

    // Rank badge
    ctx.fillStyle = i === 0 ? '#E2BD5D' : i === 1 ? '#CBD5E1' : i === 2 ? '#D97757' : opts.accent;
    ctx.beginPath();
    drawRoundRect(ctx, pad + 86, y + (rowH - 22) / 2 - 34, 68, 68, 18);
    ctx.fill();
    ctx.fillStyle = i < 2 ? '#0F172A' : '#FFFFFF';
    ctx.font = '900 34px Unbounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(item.rank), pad + 120, y + (rowH - 22) / 2 + 12);
    ctx.textAlign = 'left';

    // Country + Song
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px Montserrat, system-ui, sans-serif';
    ctx.fillText(`${item.code} · ${item.country}`, pad + 182, y + 48);

    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = '600 24px Montserrat, system-ui, sans-serif';
    const sub = `${item.artist} — «${item.song}»`;
    const clipped = sub.length > 42 ? `${sub.slice(0, 41)}…` : sub;
    ctx.fillText(clipped, pad + 182, y + 88);
  });

  // Footer
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '600 22px Montserrat, system-ui, sans-serif';
  ctx.fillText('STARVISION · Збережено для репосту', pad + 56, height - pad - 48);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

const VIBE_QUESTIONS = [
  {
    q: 'Який настрій тебе найбільше заряджає сьогодні?',
    options: [
      { label: 'Драйв і сцена', mood: 'energy' },
      { label: 'Емоції та балади', mood: 'emotion' },
      { label: 'Експеримент і сюрприз', mood: 'bold' },
    ],
  },
  {
    q: 'Який сезон STARVISION тобі ближчий?',
    options: [
      { label: 'Свіжі заявки поточного сезону', era: 'current' },
      { label: 'Легенди минулих сезонів', era: 'archive' },
      { label: 'Усе одразу — не має значення', era: 'any' },
    ],
  },
  {
    q: 'Що для тебе головне у пісні-переможці?',
    options: [
      { label: 'Харизма та перформанс', focus: 'top' },
      { label: 'Щирий текст і вокал', focus: 'vocal' },
      { label: 'Несподівана знахідка', focus: 'gem' },
    ],
  },
];

const STATUS_LABELS: Record<ScheduleStatus, string> = {
  completed: 'Завершено',
  active: 'Триває зараз',
  upcoming: 'Незабаром',
};

export function InteractiveExtrasView({
  initialSubTab = 'duplicates',
  onSignIn,
  notify,
}: InteractiveExtrasViewProps) {
  const { isAdmin, config, countries, archives, scheduleEvents, activeTheme } = useFirebase();
  const [subTab, setSubTab] = useState<ExtrasSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  // Build unified entry pool (current + all archived seasons)
  const allEntries = useMemo<UnifiedEntry[]>(() => {
    const list: UnifiedEntry[] = [];
    for (const c of countries) {
      list.push({
        key: `cur::${c.id}`,
        reactionKey: `cur_${c.id}`,
        code: c.code,
        nameUk: c.nameUk,
        artist: c.artist,
        songTitle: c.songTitle,
        seasonLabel: config.contestName,
        year: config.contestYear,
        isCurrent: true,
      });
    }
    for (const arch of archives) {
      for (let idx = 0; idx < arch.standings.length; idx++) {
        const s = arch.standings[idx];
        list.push({
          key: `arch::${arch.id}::${s.code}::${s.artist}::${s.songTitle}::${idx}`,
          reactionKey: `arch_${arch.id}_${s.code}`,
          code: s.code,
          nameUk: s.nameUk,
          artist: s.artist,
          songTitle: s.songTitle,
          seasonLabel: arch.title,
          year: arch.contestYear,
          isCurrent: false,
          rank: s.rank,
          points: s.totalPoints,
        });
      }
    }
    return list;
  }, [countries, archives, config.contestName, config.contestYear]);

  const selectablePool = useMemo(() => {
    if (countries.length > 0) return allEntries.filter((e) => e.isCurrent);
    return allEntries.slice(0, 60);
  }, [allEntries, countries.length]);

  // --- Prediction Card (Top-3) ---
  const [top3, setTop3] = useState<string[]>(() => readStoredList(PREDICT_STORAGE_KEY, 3));
  const [exporting, setExporting] = useState(false);

  const updateTop3 = (idx: number, val: string) => {
    setTop3((prev) => {
      const next = [...prev];
      if (val) {
        for (let i = 0; i < next.length; i++) {
          if (i !== idx && next[i] === val) next[i] = '';
        }
      }
      next[idx] = val;
      writeStoredList(PREDICT_STORAGE_KEY, next);
      return next;
    });
  };

  // --- My Top-5 Poll ---
  const [top5, setTop5] = useState<string[]>(() => readStoredList(TOP5_STORAGE_KEY, 5));
  const updateTop5 = (idx: number, val: string) => {
    setTop5((prev) => {
      const next = [...prev];
      if (val) {
        for (let i = 0; i < next.length; i++) {
          if (i !== idx && next[i] === val) next[i] = '';
        }
      }
      next[idx] = val;
      writeStoredList(TOP5_STORAGE_KEY, next);
      return next;
    });
  };

  const downloadRankingCard = async (mode: 'top3' | 'top5') => {
    const pickedKeys = (mode === 'top3' ? top3 : top5).filter(Boolean);
    const items = pickedKeys
      .map((k, idx) => {
        const entry = allEntries.find((e) => e.key === k);
        if (!entry) return null;
        return {
          rank: idx + 1,
          code: entry.code,
          country: entry.nameUk,
          artist: entry.artist,
          song: entry.songTitle,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (items.length === 0) {
      notify('validation', 'Нічого не обрано', 'Оберіть хоча б одну країну для картки.');
      return;
    }

    setExporting(true);
    try {
      const blob = await renderShareCardPng({
        title: mode === 'top3' ? 'МІЙ ПРОГНОЗ ТОП-3' : 'МІЙ ТОП-5',
        subtitle: `${config.contestName} · ${config.hostCity}, ${config.contestYear}`,
        contestName: config.contestName,
        items,
        accent: activeTheme.themeAccent || '#B91C1C',
        bg: activeTheme.themeBg || '#0F172A',
        ink: activeTheme.themeInk || '#FFFFFF',
      });
      if (!blob) throw new Error('Не вдалося згенерувати зображення.');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `starvision-${mode}.png`;
      a.click();
      URL.revokeObjectURL(url);
      notify('success', 'Картку збережено', 'PNG готовий для репосту в Telegram або сторіз.');
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setExporting(false);
    }
  };

  // --- Duplicate Checker ---
  const [dupQuery, setDupQuery] = useState('');
  const dupMatches = useMemo(() => {
    const q = dupQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return allEntries.filter(
      (e) =>
        e.artist.toLowerCase().includes(q) ||
        e.songTitle.toLowerCase().includes(q) ||
        e.nameUk.toLowerCase().includes(q)
    );
  }, [allEntries, dupQuery]);

  // --- Random Song ---
  const [randomScope, setRandomScope] = useState<'all' | 'current'>('all');
  const [randomPick, setRandomPick] = useState<UnifiedEntry | null>(null);
  const [spinNonce, setSpinNonce] = useState(0);

  const handleRollRandom = () => {
    const pool =
      randomScope === 'current' && countries.length > 0
        ? allEntries.filter((e) => e.isCurrent)
        : allEntries;
    if (pool.length === 0) {
      notify('info', 'Список порожній', 'Немає учасників для випадкового вибору.');
      return;
    }
    let chosen = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1 && randomPick && chosen.key === randomPick.key) {
      chosen = pool[(pool.indexOf(chosen) + 1) % pool.length];
    }
    setRandomPick(chosen);
    setSpinNonce((n) => n + 1);
  };

  // --- My Vibe Quiz (3 questions) ---
  const [vibeStep, setVibeStep] = useState(0);
  const [vibeAnswers, setVibeAnswers] = useState<number[]>([]);

  const vibeResult = useMemo(() => {
    if (vibeAnswers.length < 3 || allEntries.length === 0) return null;
    const [a0, a1, a2] = vibeAnswers;
    let pool =
      a1 === 0 && countries.length > 0
        ? allEntries.filter((e) => e.isCurrent)
        : a1 === 1 && allEntries.some((e) => !e.isCurrent)
          ? allEntries.filter((e) => !e.isCurrent)
          : allEntries;
    if (pool.length === 0) pool = allEntries;

    // Deterministic weighted scoring based on chosen answers
    const scored = pool.map((e, idx) => {
      let score = 0;
      const hash = (e.artist.length * 7 + e.songTitle.length * 13 + idx * 3) % 19;
      score += (hash + a0 * 5) % 17;
      if (a2 === 0 && e.rank && e.rank <= 5) score += 20;
      if (a2 === 1 && e.songTitle.length >= 8) score += 12;
      if (a2 === 2 && (!e.rank || e.rank > 5)) score += 14;
      if (a0 === 0 && (e.points || 0) >= 120) score += 10;
      if (a0 === 1 && e.artist.toLowerCase().includes('a')) score += 8;
      if (a0 === 2 && e.code !== 'UA') score += 6;
      return { entry: e, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.entry || null;
  }, [vibeAnswers, allEntries, countries.length]);

  // --- Schedule & Timeline ---
  const [editingEvtId, setEditingEvtId] = useState<string | null>(null);
  const [evtForm, setEvtForm] = useState({
    title: '',
    stage: 'Етап',
    dateLabel: '',
    startDate: '',
    endDate: '',
    status: 'upcoming' as ScheduleStatus,
    description: '',
    order: 1,
  });
  const [evtSaving, setEvtSaving] = useState(false);

  const displayedTimeline = useMemo(() => {
    if (scheduleEvents.length > 0) return scheduleEvents;
    // Graceful live fallback from real contest config deadlines
    return [
      {
        id: 'auto_reg',
        title: 'Подача заявок країн-учасниць',
        stage: 'Заявки',
        dateLabel: `${config.contestYear}`,
        startDate: '',
        endDate: '',
        status: countries.length > 0 ? ('completed' as ScheduleStatus) : ('active' as ScheduleStatus),
        description: `Зареєстровано країн: ${countries.length}.`,
        order: 1,
        public: true,
      },
      {
        id: 'auto_jury',
        title: 'Голосування журі та кураторів',
        stage: 'Журі',
        dateLabel: config.juryDeadline || 'За розкладом',
        startDate: '',
        endDate: '',
        status: config.juryOpen ? ('active' as ScheduleStatus) : ('upcoming' as ScheduleStatus),
        description: config.juryOpen
          ? 'Прийом бюлетенів журі відкрито.'
          : 'Голосування журі очікується або вже закрито.',
        order: 2,
        public: true,
      },
      {
        id: 'auto_tele',
        title: 'Телеголосування глядачів',
        stage: 'Глядачі',
        dateLabel: config.teleDeadline || 'За розкладом',
        startDate: '',
        endDate: '',
        status: config.teleOpen ? ('active' as ScheduleStatus) : ('upcoming' as ScheduleStatus),
        description: config.teleOpen
          ? 'Прийом кодів телеголосування відкрито.'
          : 'Глядацьке голосування очікується або вже завершено.',
        order: 3,
        public: true,
      },
      {
        id: 'auto_res',
        title: 'Оголошення результатів Гранд-фіналу',
        stage: 'Фінал',
        dateLabel: `${config.hostCity}, ${config.contestYear}`,
        startDate: '',
        endDate: '',
        status: config.resultsPublic ? ('active' as ScheduleStatus) : ('upcoming' as ScheduleStatus),
        description: config.resultsPublic
          ? 'Таблиця результатів відкрита для всіх.'
          : 'Результати буде відкрито після завершення голосування.',
        order: 4,
        public: true,
      },
    ];
  }, [scheduleEvents, config, countries.length]);

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!evtForm.title.trim() || !evtForm.dateLabel.trim()) {
      notify('validation', 'Перевірте поля', 'Вкажіть назву етапу та дату.');
      return;
    }
    setEvtSaving(true);
    try {
      await saveScheduleEvent({
        id: editingEvtId || undefined,
        ...evtForm,
        public: true,
      });
      notify('success', 'Розклад оновлено', 'Етап збережено у базі.');
      setEditingEvtId(null);
      setEvtForm({
        title: '',
        stage: 'Етап',
        dateLabel: '',
        startDate: '',
        endDate: '',
        status: 'upcoming',
        description: '',
        order: scheduleEvents.length + 1,
      });
    } catch (err) {
      notify('error', 'Помилка', err instanceof Error ? err.message : 'Не вдалося зберегти етап.');
    } finally {
      setEvtSaving(false);
    }
  };

  const tabs: Array<{ id: ExtrasSubTab; label: string; Icon: typeof Search }> = [
    { id: 'duplicates', label: 'Дублікати', Icon: Search },
    { id: 'random', label: 'Випадкова пісня', Icon: Shuffle },
    { id: 'vibe', label: 'Мій «вайб»', Icon: Sparkles },
    { id: 'predict', label: 'Прогноз Топ-3', Icon: Trophy },
    { id: 'top5', label: 'Мій Топ-5', Icon: ListOrdered },
    { id: 'timeline', label: 'Розклад', Icon: CalendarClock },
  ];

  return (
    <div className="space-y-6 pb-16">
      <div className="border-b border-[var(--border)] pb-4 space-y-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
            <Sparkles className="w-7 h-7 text-[var(--accent)]" />
            <span>Інтерактив STARVISION</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
            Усі інтерактивні інструменти з опитування каналу в одному швидкому розділі.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map(({ id, label, Icon }) => {
            const active = subTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm'
                    : 'bg-[var(--glass-bg-strong)] text-[var(--ink-secondary)] border border-[var(--border)] hover:border-[var(--accent)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. DUPLICATE CHECKER */}
      {subTab === 'duplicates' && (
        <ScrollReveal>
          <div className="min-card p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                Перевірка дублікатів артиста або пісні
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-1">
                Миттєво шукає по {allEntries.length} заявках із поточного сезону та всіх архівів STARVISION.
              </p>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dupQuery}
                onChange={(e) => setDupQuery(e.target.value)}
                placeholder="Введіть ім'я артиста або назву пісні..."
                className="min-input w-full pl-10 pr-4 py-3 text-sm font-semibold"
              />
            </div>

            {dupQuery.trim().length >= 2 && (
              dupMatches.length === 0 ? (
                <div className="rounded-2xl border border-[var(--ok)]/30 bg-[var(--surface-muted)] p-4 flex items-center gap-3 text-sm text-[var(--ok)] font-bold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Збігів не знайдено — цей артист або трек ще не заявлявся!</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 flex items-center gap-2 text-xs font-bold text-[var(--danger)]">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Знайдено збігів у базі: {dupMatches.length}</span>
                  </div>
                  <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)] overflow-hidden">
                    {dupMatches.slice(0, 40).map((m) => (
                      <div key={m.key} className="p-3.5 flex flex-wrap items-center justify-between gap-3 bg-[var(--glass-bg)]">
                        <div className="flex items-center gap-3 min-w-0">
                          <CountryFlag code={m.code} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-[var(--ink)] truncate">
                              {m.artist} — «{m.songTitle}»
                            </div>
                            <div className="text-xs text-[var(--ink-muted)] font-semibold">
                              {m.nameUk} · {m.seasonLabel}
                              {m.rank ? ` · #${m.rank}` : ''}
                              {m.points ? ` (${m.points} балів)` : ''}
                            </div>
                          </div>
                        </div>
                        <ReactionWall entryKey={m.reactionKey} compact onSignIn={onSignIn} notify={notify} />
                      </div>
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        </ScrollReveal>
      )}

      {/* 2. RANDOM SONG */}
      {subTab === 'random' && (
        <ScrollReveal>
          <div className="min-card p-6 sm:p-8 text-center space-y-6">
            <div className="space-y-2">
              <h2 className="font-display text-xl font-extrabold text-[var(--ink)]">
                Випадкова пісня
              </h2>
              <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
                Натисни кнопку — відкриється випадковий учасник для знайомства та швидких реакцій.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setRandomScope('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  randomScope === 'all'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                }`}
              >
                Усі сезони ({allEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setRandomScope('current')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  randomScope === 'current'
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                }`}
              >
                Поточний сезон ({countries.length})
              </button>
            </div>

            <button
              type="button"
              onClick={handleRollRandom}
              className="min-btn-primary inline-flex items-center gap-2.5 px-7 py-3.5 text-sm cursor-pointer"
            >
              <Shuffle className="w-4 h-4" />
              <span>Обрати випадкового учасника</span>
            </button>

            {randomPick && (
              <div
                key={spinNonce}
                className="sv-view-enter max-w-lg mx-auto rounded-3xl border border-[var(--border-strong)] bg-[var(--glass-bg-strong)] p-6 space-y-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <CountryFlag code={randomPick.code} size="lg" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--accent)]">
                      {randomPick.nameUk} · {randomPick.seasonLabel}
                    </div>
                    <div className="font-display text-lg font-black text-[var(--ink)] truncate">
                      {randomPick.artist}
                    </div>
                    <div className="text-sm font-semibold text-[var(--ink-secondary)] truncate">
                      «{randomPick.songTitle}»
                    </div>
                  </div>
                </div>
                {(randomPick.rank || randomPick.points) && (
                  <div className="text-xs font-tabular font-bold text-[var(--ink-muted)]">
                    {randomPick.rank ? `Місце: #${randomPick.rank}` : ''}
                    {randomPick.rank && randomPick.points ? ' · ' : ''}
                    {randomPick.points ? `Бали: ${randomPick.points}` : ''}
                  </div>
                )}
                <ReactionWall entryKey={randomPick.reactionKey} onSignIn={onSignIn} notify={notify} />
              </div>
            )}
          </div>
        </ScrollReveal>
      )}

      {/* 3. MY VIBE QUIZ */}
      {subTab === 'vibe' && (
        <ScrollReveal>
          <div className="min-card p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                Мій «вайб» конкурсу
              </h2>
              <span className="font-tabular text-xs font-bold text-[var(--ink-muted)]">
                {vibeAnswers.length < 3 ? `Питання ${vibeStep + 1} / 3` : 'Результат'}
              </span>
            </div>

            {vibeAnswers.length < 3 ? (
              <div key={vibeStep} className="sv-view-enter space-y-4">
                <p className="text-base font-bold text-[var(--ink)]">
                  {VIBE_QUESTIONS[vibeStep].q}
                </p>
                <div className="grid grid-cols-1 gap-2.5">
                  {VIBE_QUESTIONS[vibeStep].options.map((opt, idx) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => {
                        const next = [...vibeAnswers, idx];
                        setVibeAnswers(next);
                        if (vibeStep < 2) setVibeStep(vibeStep + 1);
                      }}
                      className="min-btn-secondary w-full text-left px-5 py-3.5 text-sm font-bold cursor-pointer hover:border-[var(--accent)]"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : vibeResult ? (
              <div className="sv-view-enter space-y-5">
                <div className="rounded-3xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-6 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
                    Твій ідеальний метч у STARVISION
                  </div>
                  <div className="flex items-center gap-4">
                    <CountryFlag code={vibeResult.code} size="lg" />
                    <div className="min-w-0">
                      <div className="font-display text-xl font-black text-[var(--ink)]">
                        {vibeResult.artist}
                      </div>
                      <div className="text-sm font-bold text-[var(--ink-secondary)]">
                        «{vibeResult.songTitle}» · {vibeResult.nameUk}
                      </div>
                      <div className="text-xs font-semibold text-[var(--ink-muted)] mt-0.5">
                        {vibeResult.seasonLabel}
                        {vibeResult.rank ? ` · #${vibeResult.rank}` : ''}
                      </div>
                    </div>
                  </div>
                  <ReactionWall entryKey={vibeResult.reactionKey} onSignIn={onSignIn} notify={notify} />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setVibeAnswers([]);
                    setVibeStep(0);
                  }}
                  className="min-btn-secondary px-5 py-2.5 text-xs font-bold cursor-pointer"
                >
                  Пройти тест ще раз
                </button>
              </div>
            ) : (
              <p className="text-sm text-[var(--ink-muted)]">
                Щоб підібрати учасника, спершу додайте країни або імпортуйте сезони STARVISION.
              </p>
            )}
          </div>
        </ScrollReveal>
      )}

      {/* 4. PREDICTION CARD (TOP-3) & 5. MY TOP-5 */}
      {(subTab === 'predict' || subTab === 'top5') && (
        <ScrollReveal>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 min-card p-6 space-y-4">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
                  {subTab === 'predict' ? 'Картка прогнозу (Топ-3)' : 'Опитування «мій топ-5»'}
                </h2>
                <p className="text-xs text-[var(--ink-muted)] mt-1">
                  Вибір зберігається локально у твоєму браузері. Картку можна завантажити PNG-файлом для репосту або зробити скріншот.
                </p>
              </div>

              <div className="space-y-3">
                {(subTab === 'predict' ? top3 : top5).map((val, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl font-display font-black text-sm flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[var(--gold)] text-slate-900'
                          : 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      }`}
                    >
                      #{idx + 1}
                    </div>
                    <select
                      value={val}
                      onChange={(e) =>
                        subTab === 'predict' ? updateTop3(idx, e.target.value) : updateTop5(idx, e.target.value)
                      }
                      className="min-input flex-1 min-w-0 px-3 py-2.5 text-xs font-semibold"
                    >
                      <option value="">Оберіть учасника...</option>
                      {selectablePool.map((e) => (
                        <option key={e.key} value={e.key}>
                          {e.code} — {e.nameUk}: {e.artist} — «{e.songTitle}»
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={exporting}
                onClick={() => downloadRankingCard(subTab === 'predict' ? 'top3' : 'top5')}
                className="min-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-xs cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{exporting ? 'Генерація...' : 'Зберегти картку PNG для репосту'}</span>
              </button>
            </div>

            {/* Live screenshot-ready preview card */}
            <div className="lg:col-span-6">
              <div
                className="rounded-3xl p-6 sm:p-8 text-white space-y-5 border border-white/20 shadow-2xl"
                style={{
                  background: `radial-gradient(circle at 12% 14%, ${activeTheme.themeAccent}88, transparent 58%), linear-gradient(145deg, #0B1020 0%, #151E38 60%, #0A0E1A 100%)`,
                }}
              >
                <div className="space-y-1">
                  <div className="text-[11px] font-extrabold tracking-[0.18em] text-[#E2BD5D] uppercase">
                    {config.contestName} · {config.contestYear}
                  </div>
                  <div className="font-display text-2xl font-black tracking-tight">
                    {subTab === 'predict' ? 'МІЙ ПРОГНОЗ ТОП-3' : 'МІЙ ТОП-5'}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {(subTab === 'predict' ? top3 : top5).map((val, idx) => {
                    const entry = allEntries.find((e) => e.key === val);
                    return (
                      <div
                        key={idx}
                        className={`rounded-2xl px-4 py-3 flex items-center gap-3.5 border ${
                          idx === 0
                            ? 'bg-[#E2BD5D]/15 border-[#E2BD5D]/45'
                            : 'bg-white/10 border-white/15'
                        }`}
                      >
                        <div className="font-display text-lg font-black w-7 text-center text-[#E2BD5D]">
                          {idx + 1}
                        </div>
                        {entry ? (
                          <div className="flex items-center gap-3 min-w-0">
                            <CountryFlag code={entry.code} size="sm" />
                            <div className="min-w-0">
                              <div className="text-sm font-extrabold truncate">{entry.nameUk}</div>
                              <div className="text-xs text-white/75 truncate">
                                {entry.artist} — «{entry.songTitle}»
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-white/45 font-semibold">Ще не обрано</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      )}

      {/* 6. SCHEDULE & TIMELINE */}
      {subTab === 'timeline' && (
        <ScrollReveal>
          <div className="space-y-5">
            <div className="min-card p-6 space-y-5">
              <h2 className="font-display text-lg font-extrabold text-[var(--ink)] flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[var(--accent)]" />
                <span>Розклад і таймлайн етапів</span>
              </h2>

              <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[var(--border-strong)]">
                {displayedTimeline.map((evt) => {
                  const dotColor =
                    evt.status === 'completed'
                      ? 'bg-[var(--ok)]'
                      : evt.status === 'active'
                        ? 'bg-[var(--accent)] sv-live-pulse'
                        : 'bg-[var(--ink-muted)]';
                  const statusTone =
                    evt.status === 'completed'
                      ? 'text-[var(--ok)]'
                      : evt.status === 'active'
                        ? 'text-[var(--accent)]'
                        : 'text-[var(--ink-muted)]';

                  return (
                    <div key={evt.id} className="relative rounded-2xl border border-[var(--border)] bg-[var(--glass-bg-strong)] p-4 space-y-1.5">
                      <span className={`absolute -left-[22px] top-5 w-3.5 h-3.5 rounded-full border-2 border-[var(--bg)] ${dotColor}`} />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                            {evt.stage}
                          </span>
                          <span className={`text-[11px] font-bold ${statusTone}`}>
                            · {STATUS_LABELS[evt.status]}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-tabular text-xs font-bold text-[var(--ink)]">
                            {evt.dateLabel}
                          </span>
                          {isAdmin && scheduleEvents.some((s) => s.id === evt.id) && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingEvtId(evt.id);
                                  setEvtForm({
                                    title: evt.title,
                                    stage: evt.stage,
                                    dateLabel: evt.dateLabel,
                                    startDate: evt.startDate,
                                    endDate: evt.endDate,
                                    status: evt.status,
                                    description: evt.description,
                                    order: evt.order,
                                  });
                                }}
                                className="p-1 text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                                aria-label="Редагувати"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await deleteScheduleEvent(evt.id);
                                    notify('success', 'Видалено', 'Етап розкладу видалено.');
                                  } catch (err) {
                                    notify(
                                      'error',
                                      'Помилка',
                                      err instanceof Error ? err.message : 'Не вдалося видалити етап.'
                                    );
                                  }
                                }}
                                className="p-1 text-[var(--danger)] cursor-pointer"
                                aria-label="Видалити"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="font-display text-sm sm:text-base font-extrabold text-[var(--ink)]">
                        {evt.title}
                      </div>
                      {evt.description && (
                        <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                          {evt.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {isAdmin && (
              <form onSubmit={handleSaveEvent} className="min-card p-6 space-y-4">
                <h3 className="font-display text-sm font-extrabold text-[var(--ink)] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[var(--accent)]" />
                  <span>{editingEvtId ? 'Редагувати етап' : 'Додати етап у розклад (Адмін)'}</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    value={evtForm.title}
                    onChange={(e) => setEvtForm({ ...evtForm, title: e.target.value })}
                    placeholder="Назва етапу"
                    className="min-input px-3 py-2 text-xs sm:col-span-2"
                    required
                  />
                  <input
                    type="text"
                    value={evtForm.stage}
                    onChange={(e) => setEvtForm({ ...evtForm, stage: e.target.value })}
                    placeholder="Мітка (напр. Фінал)"
                    className="min-input px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={evtForm.dateLabel}
                    onChange={(e) => setEvtForm({ ...evtForm, dateLabel: e.target.value })}
                    placeholder="Дата (напр. 15 січня)"
                    className="min-input px-3 py-2 text-xs"
                    required
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={evtForm.status}
                    onChange={(e) => setEvtForm({ ...evtForm, status: e.target.value as ScheduleStatus })}
                    className="min-input px-3 py-2 text-xs"
                  >
                    <option value="upcoming">Незабаром</option>
                    <option value="active">Триває зараз</option>
                    <option value="completed">Завершено</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={evtForm.order}
                    onChange={(e) => setEvtForm({ ...evtForm, order: Number(e.target.value) })}
                    placeholder="Порядок"
                    className="min-input px-3 py-2 text-xs font-tabular"
                  />
                  <input
                    type="text"
                    value={evtForm.description}
                    onChange={(e) => setEvtForm({ ...evtForm, description: e.target.value })}
                    placeholder="Короткий опис..."
                    className="min-input px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={evtSaving}
                    className="min-btn-primary px-4 py-2 text-xs cursor-pointer"
                  >
                    {evtSaving ? 'Збереження...' : editingEvtId ? 'Оновити етап' : 'Додати етап'}
                  </button>
                  {editingEvtId && (
                    <button
                      type="button"
                      onClick={() => setEditingEvtId(null)}
                      className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                    >
                      Скасувати
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </ScrollReveal>
      )}
    </div>
  );
}
