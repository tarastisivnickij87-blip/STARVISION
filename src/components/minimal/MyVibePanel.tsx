import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  RotateCcw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  getArchetypeStageKit,
  pickRandomVibeQuestions,
  resolveVibeArchetype,
  VIBE_ARCHETYPES,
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
  matches: VibeEntryCandidate[];
  palette: [string, string, string];
}): Promise<string> {
  const { archetype, contestName, matches, palette } = params;
  await preloadFlagImages(matches.map((m) => m.code));

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Не вдалося створити полотно для PNG.');

  const accent = palette[1] || '#F472B6';

  // Dark stage backdrop with palette gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#090D18');
  bg.addColorStop(0.5, palette[0]);
  bg.addColorStop(1, '#070A12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(220, 220, 40, 220, 220, 560);
  glow1.addColorStop(0, `${accent}55`);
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
  ctx.strokeStyle = `${accent}77`;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Header
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = '800 26px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#E2E8F0';
  ctx.fillText((contestName || 'STAR VISION').toUpperCase().slice(0, 28), 116, 126);

  // Title
  ctx.font = '900 66px "Unbounded", "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const titleLines = wrapCanvasText(ctx, archetype.title, W - 232, 2);
  let y = 260;
  for (const line of titleLines) {
    ctx.fillText(line, 116, y);
    y += 78;
  }

  // Two short phrases (subtitle + motto)
  y += 28;
  ctx.font = '700 34px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = '#E2E8F0';
  const subLines = wrapCanvasText(ctx, archetype.subtitle, W - 232, 2);
  for (const line of subLines) {
    ctx.fillText(line, 116, y);
    y += 48;
  }

  y += 28;
  ctx.font = 'italic 700 30px "Montserrat", system-ui, sans-serif';
  ctx.fillStyle = accent;
  const mottoLines = wrapCanvasText(ctx, `«${archetype.motto}»`, W - 232, 2);
  for (const line of mottoLines) {
    ctx.fillText(line, 116, y);
    y += 44;
  }

  // Subtle palette swatches
  y += 56;
  palette.forEach((hex, idx) => {
    const sx = 116 + idx * 116;
    ctx.beginPath();
    ctx.roundRect(sx, y, 96, 20, 10);
    ctx.fillStyle = hex;
    ctx.fill();
  });

  // Matched songs
  y += 92;
  if (matches.length > 0) {
    ctx.font = '700 22px "Montserrat", system-ui, sans-serif';
    ctx.fillStyle = '#94A3B8';
    ctx.fillText('ТВІЙ САУНДТРЕК СЕЗОНУ', 116, y);
    y += 46;
    matches.slice(0, 2).forEach((m) => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(116, y, W - 232, 118, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      drawMiniFlagOnCanvas(ctx, m.code, 148, y + 39, 58, 39, 'rgba(255,255,255,0.35)');
      ctx.font = '800 30px "Montserrat", system-ui, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(m.artist.slice(0, 32), 228, y + 24);
      ctx.font = '600 24px "Montserrat", system-ui, sans-serif';
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(`«${m.songTitle}» · ${m.nameUk}`.slice(0, 42), 228, y + 66);
      y += 140;
    });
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
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
  }, 150);
  setTimeout(() => URL.revokeObjectURL(url), 15000);
  return filename;
}

function shuffleCopy<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickRandomCrossSeasonMatches(
  pool: VibeEntryCandidate[],
  count: number,
  avoidKeys: Set<string> = new Set()
): VibeEntryCandidate[] {
  if (pool.length === 0) return [];
  const bySeason = new Map<string, VibeEntryCandidate[]>();
  for (const entry of pool) {
    const sKey = (entry.seasonLabel || (entry.isCurrent ? '__current__' : '__archive__'))
      .trim()
      .toLowerCase();
    const bucket = bySeason.get(sKey) || [];
    bucket.push(entry);
    bySeason.set(sKey, bucket);
  }

  const seasonBuckets = shuffleCopy(Array.from(bySeason.values()));
  const picked: VibeEntryCandidate[] = [];
  const usedReactionKeys = new Set<string>();

  // Pass 1: pick at most 1 random song from each shuffled season so two tracks don't share a season
  for (const bucket of seasonBuckets) {
    if (picked.length >= count) break;
    const fresh = bucket.filter(
      (e) => !avoidKeys.has(e.reactionKey) && !usedReactionKeys.has(e.reactionKey)
    );
    const candidates = fresh.length > 0 ? fresh : bucket.filter((e) => !usedReactionKeys.has(e.reactionKey));
    if (candidates.length > 0) {
      const chosen = shuffleCopy(candidates)[0];
      picked.push(chosen);
      usedReactionKeys.add(chosen.reactionKey);
    }
  }

  // Pass 2: only if fewer than `count` seasons exist in the pool, fill from remaining random entries
  if (picked.length < count) {
    const remainingFresh = shuffleCopy(
      pool.filter((e) => !usedReactionKeys.has(e.reactionKey) && !avoidKeys.has(e.reactionKey))
    );
    const remainingFallback = shuffleCopy(
      pool.filter((e) => !usedReactionKeys.has(e.reactionKey))
    );
    for (const candidate of [...remainingFresh, ...remainingFallback]) {
      if (picked.length >= count) break;
      if (!usedReactionKeys.has(candidate.reactionKey)) {
        picked.push(candidate);
        usedReactionKeys.add(candidate.reactionKey);
      }
    }
  }

  return picked;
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
  const [matchRollTick, setMatchRollTick] = useState(0);
  const [lastMatchKeys, setLastMatchKeys] = useState<string[]>([]);
  const [exportingPng, setExportingPng] = useState(false);
  const [copied, setCopied] = useState(false);

  const vibeCounts = useMemo<Record<VibeCategory, number>>(() => {
    const base: Record<VibeCategory, number> = { drama: 0, energy: 0, art: 0, chaos: 0 };
    for (const c of answersHistory) base[c] += 1;
    return base;
  }, [answersHistory]);

  const activeArchetype = useMemo<VibeArchetype | null>(() => {
    if (!vibeDone) return null;
    return resolveVibeArchetype(vibeCounts, vibeSalt);
  }, [vibeDone, vibeCounts, vibeSalt]);

  const stageKit = useMemo(() => {
    if (!activeArchetype) return null;
    return getArchetypeStageKit(activeArchetype, vibeSalt);
  }, [activeArchetype, vibeSalt]);

  const vibeMatches = useMemo<VibeEntryCandidate[]>(() => {
    if (!vibeDone || !activeArchetype || allEntries.length === 0) return [];
    const pool = hasCurrentCountries ? allEntries.filter((e) => e.isCurrent) : allEntries;
    const targetPool = pool.length > 0 ? pool : allEntries;
    void matchRollTick;
    void vibeSalt;
    return pickRandomCrossSeasonMatches(targetPool, Math.min(2, targetPool.length), new Set(lastMatchKeys));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vibeDone, activeArchetype, allEntries, hasCurrentCountries, vibeSalt, matchRollTick]);

  const rerollMatches = () => {
    setLastMatchKeys(vibeMatches.map((m) => m.reactionKey));
    setMatchRollTick((m) => m + 1);
  };

  const startQuiz = (count: 5 | 10 = questionCount) => {
    setQuestionCount(count);
    setVibeQuestions(pickRandomVibeQuestions(count));
    setVibeStep(0);
    setAnswersHistory([]);
    setVibeDone(false);
    setVibeSalt((s) => s + 1);
  };

  const handleCopyResult = async () => {
    if (!activeArchetype) return;
    const songLine = vibeMatches[0]
      ? `\n${vibeMatches[0].artist} — «${vibeMatches[0].songTitle}» (${vibeMatches[0].nameUk})`
      : '';
    const text = `Мій вайб ${contestName}: «${activeArchetype.title}»\n${activeArchetype.subtitle}\n«${activeArchetype.motto}»${songLine}`;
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
        matches: vibeMatches,
        palette: stageKit.palette,
      });
      notify('success', 'PNG вайбу збережено', `Файл ${filename} завантажено.`);
    } catch (err) {
      notify('error', 'Помилка PNG', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setExportingPng(false);
    }
  };

  const currentQuestion = vibeQuestions[vibeStep];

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
              Обери 5 або 10 питань · {VIBE_ARCHETYPES.length} варіантів і добірка пісень
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {([5, 10] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => startQuiz(cnt)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all border ${
                  questionCount === cnt
                    ? 'bg-[var(--accent)] text-white border-transparent'
                    : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                }`}
              >
                {cnt} питань
              </button>
            ))}
          </div>
        </div>

        {/* Quiz Active State */}
        {!vibeDone && currentQuestion ? (
          <div key={vibeStep} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="font-tabular text-[var(--accent)]">
                  Питання {vibeStep + 1} / {vibeQuestions.length}
                </span>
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
              {currentQuestion.options.map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    setAnswersHistory((prev) => [...prev, opt.category]);
                    if (vibeStep + 1 >= vibeQuestions.length) {
                      setVibeDone(true);
                    } else {
                      setVibeStep((s) => s + 1);
                    }
                  }}
                  className="min-btn-secondary w-full text-left px-4 py-3.5 text-sm font-semibold cursor-pointer hover:border-[var(--accent)] transition-all leading-snug"
                >
                  {opt.label}
                </button>
              ))}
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
          <div className="space-y-6">
            {/* Minimal Result Box: 1–2 short phrases + actions */}
            <div className="rounded-3xl border border-[var(--border-strong)] bg-[var(--surface-muted)] p-6 sm:p-7 space-y-4">
              <div className="space-y-2">
                <h3 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)]">
                  {activeArchetype.title}
                </h3>
                <p className="text-sm sm:text-base font-semibold text-[var(--ink-secondary)]">
                  {activeArchetype.subtitle}
                </p>
                <p className="text-sm italic font-bold text-[var(--accent)]">
                  «{activeArchetype.motto}»
                </p>
              </div>

              {/* Action Bar */}
              <div className="flex flex-wrap gap-2 pt-1">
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
                    setVibeSalt((s) => s + 1);
                    rerollMatches();
                  }}
                  className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Інший варіант</span>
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

                  {/* Top-2 Musical Matches */}
                  {vibeMatches.length > 0 && (
                    <div className="pt-2 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                          {hasCurrentCountries ? 'Твій саундтрек сезону' : 'Твій саундтрек конкурсу'} ({vibeMatches.length})
                        </div>
                        <button
                          type="button"
                          onClick={rerollMatches}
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
                                  {entry.seasonLabel ? ` · ${entry.seasonLabel}` : ''}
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
          </div>
        ) : null}
      </div>
    </div>
  );
}
