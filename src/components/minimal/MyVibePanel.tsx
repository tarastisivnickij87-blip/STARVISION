import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Flame,
  History,
  Palette,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  Zap,
} from 'lucide-react';
import {
  getArchetypeStageKit,
  pickRandomVibeQuestions,
  resolveVibeArchetype,
  VIBE_ARCHETYPES,
  VIBE_CATEGORY_META,
  VIBE_QUESTIONS,
  VibeArchetype,
  VibeCategory,
  VibeQuestion,
} from '../../lib/contestVibeTexts';
import { drawMiniFlagOnCanvas, preloadFlagImages } from '../../lib/exportVotingMatrixPng';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { EntryReviewsPanel } from './EntryReviewsPanel';
import { ReactionWall } from './ReactionWall';

export interface VibeEntryCandidate {
  reactionKey: string;
  code: string;
  nameUk: string;
  artist: string;
  songTitle: string;
  seasonLabel: string;
  isCurrent: boolean;
}

interface MyVibePanelProps {
  allEntries: VibeEntryCandidate[];
  hasCurrentCountries: boolean;
  contestName: string;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const HISTORY_STORAGE_KEY = 'sv_vibe_history_v1';
const CATEGORY_KEYS: VibeCategory[] = ['drama', 'energy', 'art', 'chaos'];

interface StoredVibeRecord {
  id: string;
  title: string;
  category: VibeCategory;
  at: number;
}

function readVibeHistory(): StoredVibeRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredVibeRecord =>
        item && typeof item.id === 'string' && typeof item.title === 'string' && CATEGORY_KEYS.includes(item.category)
    );
  } catch {
    return [];
  }
}

function writeVibeHistory(items: StoredVibeRecord[]) {
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 120)));
  } catch {
    // ignore storage errors
  }
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

async function exportVibeCardToPng(params: {
  archetype: VibeArchetype;
  contestName: string;
  counts: Record<VibeCategory, number>;
  matches: VibeEntryCandidate[];
  palette: [string, string, string];
  lighting: string;
  slot: string;
  tag: string;
  loudness: number;
  twelveOdds: number;
}): Promise<string> {
  const { archetype, contestName, counts, matches, palette, lighting, slot, tag, loudness, twelveOdds } = params;
  await preloadFlagImages(matches.map((m) => m.code));

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не вдалося створити полотно для PNG.');

  const meta = VIBE_CATEGORY_META[archetype.category];

  // Dark stage backdrop with palette gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#090D18');
  bg.addColorStop(0.5, palette[0]);
  bg.addColorStop(1, '#070A12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(220, 220, 40, 220, 220, 560);
  glow1.addColorStop(0, `${meta.color}55`);
  glow1.addColorStop(1, 'transparent');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(W - 180, H - 220, 40, W - 180, H - 220, 520);
  glow2.addColorStop(0, `${palette[2]}33`);
  glow2.addColorStop(1, 'transparent');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Inner glass card
  const cx = 64;
  const cy = 64;
  const cw = W - 128;
  const ch = H - 128;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx, cy, cw, ch, 40);
  ctx.fillStyle = 'rgba(11, 16, 30, 0.78)';
  ctx.fill();
  ctx.strokeStyle = `${meta.color}77`;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Header
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = '800 26px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText((contestName || 'STAR VISION').toUpperCase().slice(0, 28), 116, 118);

  ctx.textAlign = 'right';
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillStyle = meta.color;
  ctx.fillText(`${archetype.signatureScore} / 25`, W - 116, 120);

  // Category & tag
  ctx.textAlign = 'left';
  ctx.font = '800 22px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = meta.color;
  ctx.fillText(`${meta.label.toUpperCase()}  ·  ${tag}`, 116, 182);

  // Archetype Title
  ctx.font = '900 62px "Unbounded", "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const titleLines = wrapCanvasText(ctx, archetype.title, W - 232, 2);
  let y = 236;
  for (const line of titleLines) {
    ctx.fillText(line, 116, y);
    y += 74;
  }

  ctx.font = '700 30px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#CBD5E1';
  const subLines = wrapCanvasText(ctx, archetype.subtitle, W - 232, 2);
  for (const line of subLines) {
    ctx.fillText(line, 116, y + 6);
    y += 42;
  }

  y += 28;
  ctx.font = '500 26px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  const descLines = wrapCanvasText(ctx, archetype.description, W - 232, 3);
  for (const line of descLines) {
    ctx.fillText(line, 116, y);
    y += 38;
  }

  // Palette swatches
  y += 30;
  ctx.font = '700 20px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('ПАЛІТРА ТВОГО ВАЙБУ', 116, y);
  y += 34;
  palette.forEach((hex, idx) => {
    const sx = 116 + idx * 144;
    ctx.beginPath();
    ctx.roundRect(sx, y, 124, 46, 14);
    ctx.fillStyle = hex;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Meters
  ctx.textAlign = 'right';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText(`ГУЧНІСТЬ ${loudness}%  ·  ШАНС 12Б ${twelveOdds}%`, W - 116, y + 12);

  // Category mix bars
  y += 78;
  const totalCount = Math.max(1, CATEGORY_KEYS.reduce((acc, k) => acc + counts[k], 0));
  ctx.textAlign = 'left';
  ctx.font = '700 20px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('БАЛАНС СТИХІЙ', 116, y);
  y += 34;

  const colW = (W - 232 - 36) / 2;
  CATEGORY_KEYS.forEach((cat, idx) => {
    const row = Math.floor(idx / 2);
    const col = idx % 2;
    const bx = 116 + col * (colW + 36);
    const by = y + row * 58;
    const pct = Math.round((counts[cat] / totalCount) * 100);
    const cm = VIBE_CATEGORY_META[cat];

    ctx.font = '700 20px "Montserrat", system-ui, sans-serif';
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'left';
    ctx.fillText(cm.label, bx, by);
    ctx.textAlign = 'right';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillStyle = cm.color;
    ctx.fillText(`${pct}%`, bx + colW, by);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(bx, by + 30, colW, 12, 6);
    ctx.fill();

    ctx.fillStyle = cm.color;
    ctx.beginPath();
    ctx.roundRect(bx, by + 30, Math.max(12, Math.round((pct / 100) * colW)), 12, 6);
    ctx.fill();
  });

  // Stage kit & motto box
  y += 136;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(116, y, W - 232, 168, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.font = '600 22px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(`Світло: ${lighting}`.slice(0, 62), 146, y + 26);
  ctx.fillText(`Слот: ${slot}`.slice(0, 62), 146, y + 64);

  ctx.font = 'italic 700 25px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = meta.color;
  ctx.fillText(`«${archetype.motto}»`.slice(0, 56), 146, y + 112);

  // Top matched song with real flag
  y += 196;
  if (matches[0]) {
    const m = matches[0];
    ctx.font = '700 20px "Montserrat", system-ui, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('ТВІЙ САУНДТРЕК СЕЗОНУ', 116, y);
    y += 38;
    drawMiniFlagOnCanvas(ctx, m.code, 116, y + 4, 54, 36, 'rgba(255,255,255,0.35)');
    ctx.font = '800 30px "Montserrat", system-ui, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`${m.artist} — «${m.songTitle}»`.slice(0, 38), 186, y + 2);
    ctx.font = '600 22px "Montserrat", system-ui, sans-serif';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(`${m.nameUk} · ${m.seasonLabel}`, 186, y + 40);
  }

  // Footer
  ctx.font = '700 20px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(203, 213, 225, 0.72)';
  ctx.textAlign = 'left';
  ctx.fillText('МІЙ ВАЙБ КОНКУРСУ', 116, H - 122);
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleDateString('uk-UA'), W - 116, H - 122);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Не вдалося сформувати PNG.'))),
      'image/png',
      1
    );
  });

  const filename = `starvision-vibe-${archetype.id}.png`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}

export function MyVibePanel({
  allEntries,
  hasCurrentCountries,
  contestName,
  onSignIn,
  notify,
}: MyVibePanelProps) {
  const [questionCount, setQuestionCount] = useState<5 | 10>(5);
  const [vibeQuestions, setVibeQuestions] = useState<VibeQuestion[]>(() =>
    pickRandomVibeQuestions(5)
  );
  const [vibeStep, setVibeStep] = useState(0);
  const [answersHistory, setAnswersHistory] = useState<VibeCategory[]>([]);
  const [vibeDone, setVibeDone] = useState(false);
  const [vibeSalt, setVibeSalt] = useState(0);
  const [matchOffset, setMatchOffset] = useState(0);
  const [manualArchetype, setManualArchetype] = useState<VibeArchetype | null>(null);
  const [exportingPng, setExportingPng] = useState(false);
  const [copied, setCopied] = useState(false);

  // Saved collection in localStorage
  const [unlocked, setUnlocked] = useState<StoredVibeRecord[]>(() =>
    typeof window !== 'undefined' ? readVibeHistory() : []
  );

  // Catalog browser state
  const [catalogOpen, setCatalogOpen] = useState(false);
  const [catalogFilter, setCatalogFilter] = useState<'all' | VibeCategory>('all');
  const [catalogSearch, setCatalogSearch] = useState('');

  const vibeCounts = useMemo<Record<VibeCategory, number>>(() => {
    const base: Record<VibeCategory, number> = { drama: 0, energy: 0, art: 0, chaos: 0 };
    for (const c of answersHistory) base[c] += 1;
    return base;
  }, [answersHistory]);

  const activeArchetype = useMemo<VibeArchetype | null>(() => {
    if (!vibeDone) return null;
    if (manualArchetype) return manualArchetype;
    return resolveVibeArchetype(vibeCounts, vibeSalt);
  }, [vibeDone, manualArchetype, vibeCounts, vibeSalt]);

  // Save unlocked archetype to local collection
  useEffect(() => {
    if (!vibeDone || !activeArchetype) return;
    setUnlocked((prev) => {
      const filtered = prev.filter((item) => item.id !== activeArchetype.id);
      const next: StoredVibeRecord[] = [
        {
          id: activeArchetype.id,
          title: activeArchetype.title,
          category: activeArchetype.category,
          at: Date.now(),
        },
        ...filtered,
      ];
      writeVibeHistory(next);
      return next;
    });
  }, [vibeDone, activeArchetype]);

  const unlockedIds = useMemo(() => new Set(unlocked.map((u) => u.id)), [unlocked]);

  const stageKit = useMemo(() => {
    if (!activeArchetype) return null;
    return getArchetypeStageKit(activeArchetype, vibeSalt);
  }, [activeArchetype, vibeSalt]);

  const vibeMatches = useMemo<VibeEntryCandidate[]>(() => {
    if (!vibeDone || !activeArchetype || allEntries.length === 0) return [];
    const pool = hasCurrentCountries ? allEntries.filter((e) => e.isCurrent) : allEntries;
    const targetPool = pool.length > 0 ? pool : allEntries;
    const baseSeed = Math.abs(
      activeArchetype.title.length * 7 +
        activeArchetype.signatureScore * 13 +
        vibeSalt * 11 +
        matchOffset * 5
    );
    const count = Math.min(3, targetPool.length);
    const picked: VibeEntryCandidate[] = [];
    for (let i = 0; i < count; i++) {
      const idx = (baseSeed + i * 3) % targetPool.length;
      const item = targetPool[idx];
      if (item && !picked.some((p) => p.reactionKey === item.reactionKey)) {
        picked.push(item);
      } else {
        const fallback = targetPool[(idx + 1) % targetPool.length];
        if (fallback && !picked.some((p) => p.reactionKey === fallback.reactionKey)) {
          picked.push(fallback);
        }
      }
    }
    return picked;
  }, [vibeDone, activeArchetype, allEntries, hasCurrentCountries, vibeSalt, matchOffset]);

  const displayCounts = useMemo<Record<VibeCategory, number>>(() => {
    const sum = CATEGORY_KEYS.reduce((a, k) => a + vibeCounts[k], 0);
    if (sum > 0) return vibeCounts;
    if (!activeArchetype) return { drama: 1, energy: 1, art: 1, chaos: 1 };
    // Instant/catalog preview balanced mix centered on archetype category
    const base: Record<VibeCategory, number> = { drama: 1, energy: 1, art: 1, chaos: 1 };
    base[activeArchetype.category] = 4;
    return base;
  }, [vibeCounts, activeArchetype]);

  const totalVotes = Math.max(1, CATEGORY_KEYS.reduce((a, k) => a + displayCounts[k], 0));

  const startQuiz = (count: 5 | 10 = questionCount) => {
    setQuestionCount(count);
    setVibeQuestions(pickRandomVibeQuestions(count));
    setVibeStep(0);
    setAnswersHistory([]);
    setManualArchetype(null);
    setVibeDone(false);
    setVibeSalt((s) => s + 1);
  };

  const handleInstantVibe = () => {
    const picked = VIBE_ARCHETYPES[Math.floor(Math.random() * VIBE_ARCHETYPES.length)];
    setAnswersHistory([]);
    setManualArchetype(picked);
    setVibeDone(true);
    setVibeSalt((s) => s + 1);
    setMatchOffset((m) => m + 1);
  };

  const openArchetype = (arch: VibeArchetype) => {
    setManualArchetype(arch);
    setVibeDone(true);
    setVibeSalt((s) => s + 1);
  };

  const handleCopyResult = async () => {
    if (!activeArchetype || !stageKit) return;
    const meta = VIBE_CATEGORY_META[activeArchetype.category];
    const songLine = vibeMatches[0]
      ? `\nСаундтрек сезону: ${vibeMatches[0].artist} — «${vibeMatches[0].songTitle}» (${vibeMatches[0].nameUk})`
      : '';
    const text = `Мій вайб ${contestName}: «${activeArchetype.title}» (${meta.label}, ${activeArchetype.signatureScore}/25) ${stageKit.tag}\n${activeArchetype.subtitle}\n«${activeArchetype.motto}»${songLine}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      notify('success', 'Скопійовано', 'Твій вайб скопійовано в буфер обміну.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('info', 'Не вдалося скопіювати', 'Скопіюй текст результату вручну.');
    }
  };

  const handleExportPng = async () => {
    if (!activeArchetype || !stageKit) return;
    setExportingPng(true);
    try {
      const filename = await exportVibeCardToPng({
        archetype: activeArchetype,
        contestName,
        counts: displayCounts,
        matches: vibeMatches,
        palette: stageKit.palette,
        lighting: stageKit.lighting,
        slot: stageKit.slot,
        tag: stageKit.tag,
        loudness: stageKit.loudness,
        twelveOdds: stageKit.twelveOdds,
      });
      notify('success', 'PNG вайбу збережено', `Файл ${filename} завантажено.`);
    } catch (err) {
      notify('error', 'Помилка PNG', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setExportingPng(false);
    }
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return VIBE_ARCHETYPES.filter((a) => {
      if (catalogFilter !== 'all' && a.category !== catalogFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.motto.toLowerCase().includes(q)
      );
    });
  }, [catalogFilter, catalogSearch]);

  const currentQuestion = vibeQuestions[vibeStep];
  const leadingCategory = useMemo<VibeCategory | null>(() => {
    if (answersHistory.length === 0) return null;
    const sorted = [...CATEGORY_KEYS].sort((a, b) => vibeCounts[b] - vibeCounts[a]);
    return sorted[0];
  }, [answersHistory.length, vibeCounts]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Main Quiz / Result Card */}
      <div className="min-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--ink)] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[var(--accent)]" />
              <span>Мій «вайб» конкурсу</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              {VIBE_QUESTIONS.length} питань · {VIBE_ARCHETYPES.length} архетипів · Сценічний сет і PNG-картка
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {([5, 10] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => startQuiz(cnt)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all border ${
                  !vibeDone && questionCount === cnt
                    ? 'bg-[var(--accent)] text-white border-transparent'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                }`}
              >
                {cnt} питань
              </button>
            ))}
            <button
              type="button"
              onClick={handleInstantVibe}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer"
              title="Отримати випадковий архетип миттєво"
            >
              <Zap className="w-3.5 h-3.5 text-[var(--gold)]" />
              <span>Миттєво</span>
            </button>
          </div>
        </div>

        {/* Quiz Active State */}
        {!vibeDone && currentQuestion ? (
          <div key={vibeStep} className="sv-enter space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="font-tabular text-[var(--accent)]">
                  Питання {vibeStep + 1} / {vibeQuestions.length}
                </span>
                {leadingCategory && (
                  <span
                    className="inline-flex items-center gap-1.5"
                    style={{ color: VIBE_CATEGORY_META[leadingCategory].color }}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    Схиляється до: {VIBE_CATEGORY_META[leadingCategory].label}
                  </span>
                )}
              </div>
              <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-300"
                  style={{
                    width: `${Math.round((vibeStep / Math.max(1, vibeQuestions.length)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <p className="text-base sm:text-xl font-bold text-[var(--ink)] leading-snug">
              {currentQuestion.question}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {currentQuestion.options.map((opt) => {
                const catMeta = VIBE_CATEGORY_META[opt.category];
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setAnswersHistory((prev) => [...prev, opt.category]);
                      setManualArchetype(null);
                      if (vibeStep + 1 >= vibeQuestions.length) {
                        setVibeDone(true);
                      } else {
                        setVibeStep((s) => s + 1);
                      }
                    }}
                    className="min-btn-secondary group w-full text-left px-4 py-3.5 text-sm font-semibold cursor-pointer hover:border-[var(--accent)] transition-all flex items-start gap-2.5"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5 opacity-75 group-hover:opacity-100 transition-opacity"
                      style={{ backgroundColor: catMeta.color }}
                    />
                    <span className="leading-snug">{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              {vibeStep > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setAnswersHistory((prev) => prev.slice(0, -1));
                    setVibeStep((s) => Math.max(0, s - 1));
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Попереднє питання</span>
                </button>
              ) : (
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Обери відповідь, яка найбільше відгукується
                </span>
              )}
              <button
                type="button"
                onClick={() => startQuiz(questionCount)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                <span>Перемішати питання</span>
              </button>
            </div>
          </div>
        ) : activeArchetype && stageKit ? (
          <div className="sv-enter space-y-6">
            {(() => {
              const meta = VIBE_CATEGORY_META[activeArchetype.category];
              return (
                <>
                  {/* Hero Archetype Result Box */}
                  <div
                    className="rounded-3xl border p-6 sm:p-7 space-y-5"
                    style={{
                      borderColor: `${meta.color}66`,
                      background: `linear-gradient(135deg, ${meta.color}1F 0%, transparent 72%)`,
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="text-xs font-extrabold uppercase tracking-wider"
                          style={{ color: meta.color }}
                        >
                          {meta.label}
                        </span>
                        <span className="text-xs font-semibold text-[var(--ink-muted)]">
                          {stageKit.tag}
                        </span>
                      </div>
                      <span className="font-tabular text-xs font-bold text-[var(--ink-muted)]">
                        Вайб-бал: <span className="text-[var(--ink)]">{activeArchetype.signatureScore} / 25</span>
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)]">
                        {activeArchetype.title}
                      </h3>
                      <p className="text-sm sm:text-base font-semibold text-[var(--ink-secondary)] mt-1">
                        {activeArchetype.subtitle}
                      </p>
                    </div>

                    <p className="text-sm text-[var(--ink)] leading-relaxed">
                      {activeArchetype.description}
                    </p>

                    {/* Stage Tip & Motto */}
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs sm:text-sm space-y-1.5">
                      <div className="font-bold text-[var(--ink)]">Порада для сцени:</div>
                      <div className="text-[var(--ink-secondary)]">{activeArchetype.stageTip}</div>
                      <div className="italic font-bold pt-1" style={{ color: meta.color }}>
                        «{activeArchetype.motto}»
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={exportingPng}
                        onClick={handleExportPng}
                        className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{exportingPng ? 'Створення PNG...' : 'Зберегти картку PNG'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyResult}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-[var(--ok)]" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copied ? 'Скопійовано!' : 'Скопіювати'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setManualArchetype(null);
                          setVibeSalt((s) => s + 1);
                          setMatchOffset((m) => m + 1);
                        }}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        <span>Інший архетип</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startQuiz(questionCount)}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Пройти знову</span>
                      </button>
                    </div>
                  </div>

                  {/* Category Mix + Stage Kit */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* 4-Element Breakdown */}
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 space-y-3.5">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                        Баланс твоїх стихій
                      </div>
                      <div className="space-y-3">
                        {CATEGORY_KEYS.map((cat) => {
                          const cm = VIBE_CATEGORY_META[cat];
                          const pct = Math.round((displayCounts[cat] / totalVotes) * 100);
                          return (
                            <div key={cat} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span className="text-[var(--ink)]">{cm.label}</span>
                                <span className="font-tabular" style={{ color: cm.color }}>
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-[var(--border)] overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-500"
                                  style={{ width: `${pct}%`, backgroundColor: cm.color }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Generated Stage Vibe Kit */}
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
                          <Palette className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Твій сценічний сет</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {stageKit.palette.map((hex) => (
                            <span
                              key={hex}
                              className="w-5 h-5 rounded-full border border-white/40 shadow-xs"
                              style={{ backgroundColor: hex }}
                              title={hex}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="space-y-2 text-xs">
                        <div>
                          <span className="font-bold text-[var(--ink)]">Світло: </span>
                          <span className="text-[var(--ink-secondary)]">{stageKit.lighting}</span>
                        </div>
                        <div>
                          <span className="font-bold text-[var(--ink)]">Ідеальний слот: </span>
                          <span className="text-[var(--ink-secondary)]">{stageKit.slot}</span>
                        </div>
                        <div>
                          <span className="font-bold text-[var(--ink)]">Атмосфера залу: </span>
                          <span className="text-[var(--ink-secondary)]">{stageKit.crowdMood}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-2.5">
                          <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                            Гучність арени
                          </div>
                          <div className="font-tabular text-base font-black text-[var(--ink)]">
                            {stageKit.loudness}%
                          </div>
                        </div>
                        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-2.5">
                          <div className="text-[11px] font-semibold text-[var(--ink-muted)]">
                            Шанс на 12 балів
                          </div>
                          <div className="font-tabular text-base font-black text-[var(--accent)]">
                            {stageKit.twelveOdds}%
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Vibe Chemistry (Best Duo & Opposite Spark) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openArchetype(stageKit.duo)}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] p-4 text-left transition-all cursor-pointer space-y-1"
                    >
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--ok)] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        <span>Найкращий дует</span>
                      </div>
                      <div className="font-display text-sm font-extrabold text-[var(--ink)]">
                        {stageKit.duo.title}
                      </div>
                      <div className="text-xs text-[var(--ink-secondary)] line-clamp-1">
                        {stageKit.duo.subtitle}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => openArchetype(stageKit.spark)}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] p-4 text-left transition-all cursor-pointer space-y-1"
                    >
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--warn)] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        <span>Контрастна іскра</span>
                      </div>
                      <div className="font-display text-sm font-extrabold text-[var(--ink)]">
                        {stageKit.spark.title}
                      </div>
                      <div className="text-xs text-[var(--ink-secondary)] line-clamp-1">
                        {stageKit.spark.subtitle}
                      </div>
                    </button>
                  </div>

                  {/* Top-3 Musical Matches */}
                  {vibeMatches.length > 0 && (
                    <div className="pt-2 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                          Твій саундтрек сезону ({vibeMatches.length})
                        </div>
                        <button
                          type="button"
                          onClick={() => setMatchOffset((m) => m + 1)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          <Shuffle className="w-3 h-3" />
                          <span>Інші пісні</span>
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-3">
                        {vibeMatches.map((entry, idx) => (
                          <div
                            key={`${entry.reactionKey}_${idx}`}
                            className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="font-tabular text-xs font-extrabold text-[var(--accent)] w-5 shrink-0">
                                #{idx + 1}
                              </span>
                              <CountryFlag code={entry.code} size="md" />
                              <div className="min-w-0">
                                <div className="font-display text-sm font-extrabold text-[var(--ink)] truncate">
                                  {entry.artist}
                                </div>
                                <div className="text-xs font-semibold text-[var(--ink-secondary)] truncate">
                                  «{entry.songTitle}» · {entry.nameUk}
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <ReactionWall
                                entryKey={entry.reactionKey}
                                onSignIn={onSignIn}
                                notify={notify}
                              />
                              <EntryReviewsPanel
                                entryKey={entry.reactionKey}
                                title={`${entry.artist} — «${entry.songTitle}»`}
                                subtitle={`${entry.nameUk} · ${entry.seasonLabel}`}
                                onSignIn={onSignIn}
                                notify={notify}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : null}
      </div>

      {/* Collection & History */}
      <div className="min-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[var(--ink)] flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--accent)]" />
              <span>Моя колекція вайбів</span>
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Відкрито{' '}
              <span className="font-tabular font-bold text-[var(--ink)]">
                {unlocked.length} / {VIBE_ARCHETYPES.length}
              </span>{' '}
              унікальних архетипів
            </p>
          </div>
          {unlocked.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setUnlocked([]);
                writeVibeHistory([]);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Очистити</span>
            </button>
          )}
        </div>

        <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-all duration-500"
            style={{ width: `${Math.min(100, Math.round((unlocked.length / VIBE_ARCHETYPES.length) * 100))}%` }}
          />
        </div>

        {unlocked.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {unlocked.slice(0, 12).map((item) => {
              const found = VIBE_ARCHETYPES.find((a) => a.id === item.id);
              const cm = VIBE_CATEGORY_META[item.category];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => found && openArchetype(found)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] text-xs font-semibold text-[var(--ink)] cursor-pointer transition-all"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: cm.color }}
                  />
                  <span>{item.title}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-muted)]">
            Пройди тест або натисни «Миттєво», щоб почати збирати свою колекцію вайбів.
          </p>
        )}
      </div>

      {/* Expandable Catalog of All 108 Archetypes */}
      <div className="min-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm sm:text-base font-extrabold text-[var(--ink)]">
              Каталог усіх {VIBE_ARCHETYPES.length} архетипів
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Фільтруй за стихією, шукай і відкривай будь-який образ
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCatalogOpen((prev) => !prev)}
            className="min-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
          >
            {catalogOpen ? 'Сховати каталог' : 'Показати всі архетипи'}
          </button>
        </div>

        {catalogOpen && (
          <div className="space-y-4 pt-2 border-t border-[var(--border)]">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setCatalogFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-all ${
                    catalogFilter === 'all'
                      ? 'bg-[var(--accent)] text-white border-transparent'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                  }`}
                >
                  Усі ({VIBE_ARCHETYPES.length})
                </button>
                {CATEGORY_KEYS.map((cat) => {
                  const cm = VIBE_CATEGORY_META[cat];
                  const active = catalogFilter === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatalogFilter(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-all inline-flex items-center gap-1.5 ${
                        active
                          ? 'text-white border-transparent'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                      }`}
                      style={active ? { backgroundColor: cm.color } : undefined}
                    >
                      {!active && (
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: cm.color }}
                        />
                      )}
                      <span>{cm.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Пошук архетипу..."
                  className="min-input w-full pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            {filteredCatalog.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)] text-center py-6">
                За вашим запитом архетипів не знайдено.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[420px] overflow-y-auto min-scroll pr-1">
                {filteredCatalog.map((arch) => {
                  const cm = VIBE_CATEGORY_META[arch.category];
                  const isUnlocked = unlockedIds.has(arch.id);
                  return (
                    <button
                      key={arch.id}
                      type="button"
                      onClick={() => {
                        openArchetype(arch);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] p-3.5 text-left space-y-1 cursor-pointer transition-all"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[10px] font-extrabold uppercase tracking-wider"
                          style={{ color: cm.color }}
                        >
                          {cm.label}
                        </span>
                        {isUnlocked && (
                          <span className="text-[10px] font-bold text-[var(--ok)]">Відкрито</span>
                        )}
                      </div>
                      <div className="font-display text-xs sm:text-sm font-extrabold text-[var(--ink)] leading-snug">
                        {arch.title}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)] line-clamp-2">
                        {arch.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
