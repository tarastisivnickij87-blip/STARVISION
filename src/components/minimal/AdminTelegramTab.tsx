import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileText,
  Music,
  Palette,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  isTelegramArchive,
  removeCountry,
  repairAllArchivesAndCountries,
} from '../../lib/firestoreService';
import { FirestoreCountry } from '../../lib/firestoreTypes';
import { TelegramDetectedSong } from '../../lib/telegramClient';
import {
  parseTelegramDesktopExport,
  parseTelegramPlainText,
  TelegramExportParseResult,
} from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ConfirmActionModal } from './ConfirmActionModal';

interface AdminTelegramTabProps {
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

export function AdminTelegramTab({ notify }: AdminTelegramTabProps) {
  const {
    countries,
    archives,
    countryHistories,
    telegramStatus,
    telegramPosts,
    telegramSongs,
    telegramDesign,
    telegramDesignHistory,
    telegramSyncing,
    telegramNextSyncAt,
    autoImportSongs,
    setAutoImportSongs,
    importTelegramSongs,
    importPastSeasonSongs,
    clearTelegramArchives,
    refreshTelegramFeed,
  } = useFirebase();

  const [importing, setImporting] = useState(false);
  const [exportPreview, setExportPreview] = useState<TelegramExportParseResult | null>(null);
  const [selectedSeasonKeys, setSelectedSeasonKeys] = useState<Set<string>>(new Set());
  const [expandedSeasonKey, setExpandedSeasonKey] = useState<string | null>(null);
  const [exportImporting, setExportImporting] = useState(false);
  const [repairingArchives, setRepairingArchives] = useState(false);
  const [confirmRepairOpen, setConfirmRepairOpen] = useState(false);
  const [confirmClearTgArchives, setConfirmClearTgArchives] = useState(false);
  const [clearingTgArchives, setClearingTgArchives] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [updateExistingArchives, setUpdateExistingArchives] = useState(true);
  const [countryToDelete, setCountryToDelete] = useState<FirestoreCountry | null>(null);
  const [deletingCountry, setDeletingCountry] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const telegramArchivesCount = useMemo(
    () => archives.filter((a) => isTelegramArchive(a)).length,
    [archives]
  );
  const nonTelegramArchivesCount = archives.length - telegramArchivesCount;

  useEffect(() => {
    const update = () => {
      const diff = Math.ceil((telegramNextSyncAt - Date.now()) / 1000);
      setSecondsLeft(Math.max(1, Math.min(60, diff > 0 ? diff : 60)));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [telegramNextSyncAt]);

  const handleExportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseTelegramDesktopExport(text);
      setExportPreview(result);
      setSelectedSeasonKeys(new Set(result.seasonGroups.map((g) => g.key)));
      setExpandedSeasonKey(result.seasonGroups[0]?.key ?? null);
      if (result.songs.length === 0) {
        notify(
          'info',
          'Пісень не знайдено',
          `Проскановано ${result.totalMessages} повідомлень (відсіяно: ${result.skippedMessages}), але жодного валідного запису не виявлено.`
        );
      } else {
        notify(
          'success',
          'Історію проскановано',
          `Знайдено ${result.songs.length} записів у ${result.seasonGroups.length} сезонах. Відсіяно зайвих повідомлень: ${result.skippedMessages}.`
        );
      }
    } catch (err) {
      setExportPreview(null);
      setSelectedSeasonKeys(new Set());
      setExpandedSeasonKey(null);
      notify(
        'error',
        'Помилка читання файлу',
        err instanceof Error ? err.message : 'Оберіть коректний файл result.json із Telegram Desktop.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleParsePastedText = () => {
    if (!pasteText.trim()) {
      notify('validation', 'Порожнє поле', 'Вставте текст зі списком учасників і результатами.');
      return;
    }
    try {
      const result = parseTelegramPlainText(pasteText);
      setExportPreview(result);
      setSelectedSeasonKeys(new Set(result.seasonGroups.map((g) => g.key)));
      setExpandedSeasonKey(result.seasonGroups[0]?.key ?? null);
      if (result.songs.length === 0) {
        notify(
          'info',
          'Нічого не розпізнано',
          'Перевірте, чи є назва сезону (наприклад, STARVISION 04), прапори країн і рядки формату «1.🇺🇦 Артист - Пісня».'
        );
      } else {
        notify(
          'success',
          'Текст розпізнано',
          `Знайдено ${result.songs.length} записів у ${result.seasonGroups.length} сезонах. Перевірте список нижче перед імпортом.`
        );
      }
    } catch (err) {
      notify(
        'error',
        'Помилка читання тексту',
        err instanceof Error ? err.message : 'Не вдалося розібрати вставлений текст.'
      );
    }
  };

  const handleCommitExport = async () => {
    if (!exportPreview || exportPreview.songs.length === 0) return;
    const chosenGroups = exportPreview.seasonGroups.filter((g) => selectedSeasonKeys.has(g.key));
    const chosenSongs = chosenGroups.flatMap((g) => g.songs);
    if (chosenSongs.length === 0) {
      notify('validation', 'Нічого не обрано', 'Позначте хоча б один сезон для імпорту.');
      return;
    }
    setExportImporting(true);
    try {
      const archiveRes = await importPastSeasonSongs(chosenSongs, {
        updateExisting: updateExistingArchives,
      });
      const unsorted = chosenSongs.filter((s) => !s.season && !s.year);
      const currentAdded = unsorted.length > 0 ? await importTelegramSongs(unsorted) : 0;
      notify(
        'success',
        'Перенесення завершено',
        `Оновлено/додано сезонів STARVISION: ${archiveRes.editions} (учасників: ${archiveRes.songs})${
          currentAdded > 0 ? `, у поточний сезон: ${currentAdded}` : ''
        }. Дані назавжди збережені у Firebase і не зникають після оновлень на GitHub/Vercel.`
      );
      setExportPreview(null);
      setSelectedSeasonKeys(new Set());
      setExpandedSeasonKey(null);
    } catch (err) {
      notify(
        'error',
        'Помилка імпорту',
        err instanceof Error ? err.message : 'Не вдалося перенести історію сезонів.'
      );
    } finally {
      setExportImporting(false);
    }
  };

  const handleClearTelegramArchives = async () => {
    setClearingTgArchives(true);
    try {
      const deleted = await clearTelegramArchives();
      setConfirmClearTgArchives(false);
      notify(
        'success',
        'Telegram-архіви очищено',
        `Видалено лише імпортованих із Telegram сезонів: ${deleted}. Вручну додані й проведені сезони (${nonTelegramArchivesCount}) залишилися недоторканими.`
      );
    } catch (err) {
      notify(
        'error',
        'Помилка очищення',
        err instanceof Error ? err.message : 'Не вдалося видалити Telegram-архіви.'
      );
    } finally {
      setClearingTgArchives(false);
    }
  };

  const findContestCountryForSong = useMemo(() => {
    const byCode = new Map<string, FirestoreCountry>();
    const byTrack = new Map<string, FirestoreCountry>();
    for (const c of countries) {
      byCode.set(c.code.toUpperCase(), c);
      byTrack.set(`${c.artist.trim().toLowerCase()}::${c.songTitle.trim().toLowerCase()}`, c);
    }
    return (song: TelegramDetectedSong): FirestoreCountry | undefined => {
      const code = (song.countryCode || '').trim().toUpperCase();
      if (code && code !== 'XX') {
        const found = byCode.get(code);
        if (found) return found;
      }
      const key = `${song.artist.trim().toLowerCase()}::${song.songTitle.trim().toLowerCase()}`;
      return byTrack.get(key);
    };
  }, [countries]);

  const unimportedSongs = useMemo(
    () => telegramSongs.filter((s) => !findContestCountryForSong(s)),
    [telegramSongs, findContestCountryForSong]
  );

  const filteredContestCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    const sorted = [...countries].sort((a, b) => (a.runningOrder || 0) - (b.runningOrder || 0));
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.nameUk.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q) ||
        c.songTitle.toLowerCase().includes(q)
    );
  }, [countries, countrySearch]);

  const handleConfirmDeleteCountry = async () => {
    if (!countryToDelete) return;
    setDeletingCountry(true);
    try {
      await removeCountry(countryToDelete.id);
      notify(
        'success',
        'Країну видалено',
        `${countryToDelete.nameUk} (${countryToDelete.artist} — «${countryToDelete.songTitle}») прибрано з поточного конкурсу.`
      );
      setCountryToDelete(null);
    } catch (err) {
      notify(
        'error',
        'Не вдалося видалити',
        err instanceof Error ? err.message : 'Перевірте права адміністратора та спробуйте ще раз.'
      );
    } finally {
      setDeletingCountry(false);
    }
  };

  const handleImportSongs = async (subset?: TelegramDetectedSong[]) => {
    setImporting(true);
    try {
      const added = await importTelegramSongs(subset);
      if (added > 0) {
        notify(
          'success',
          'Пісні додано',
          `Додано ${added} ${added === 1 ? 'нову пісню' : 'нових пісень'} у конкурс. Існуючі записи та кураторів збережено.`
        );
      } else {
        notify('info', 'Без змін', 'Усі вибрані пісні вже є у конкурсі.');
      }
    } catch {
      notify('error', 'Помилка імпорту', 'Не вдалося додати пісні. Перевірте права адміністратора.');
    } finally {
      setImporting(false);
    }
  };

  const handleSync = async () => {
    const res = await refreshTelegramFeed(true);
    notify(
      res.ok ? 'success' : 'info',
      res.ok ? 'Синхронізовано' : 'Стан Telegram',
      res.message || 'Перевірено оновлення каналу.'
    );
  };

  const checks = [
    {
      label: 'TELEGRAM_BOT_TOKEN та TELEGRAM_CHANNEL_ID',
      ok: telegramStatus.configured,
      hint: 'Обов’язково для читання публікацій каналу кожні 60 секунд.',
    },
    {
      label: 'TELEGRAM_ADMIN_USER_ID',
      ok: telegramStatus.hasAdminTelegramId,
      hint: 'Обмежує команду /new Design виключно вашим Telegram from.id.',
    },
    {
      label: 'TELEGRAM_WEBHOOK_SECRET',
      ok: telegramStatus.hasWebhookSecret,
      hint: 'Рекомендовано при використанні webhook (/api/telegram/webhook).',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Status overview */}
      <div className="min-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--ink)] flex items-center gap-2">
              <Radio className="w-4 h-4 text-[var(--accent)]" />
              Синхронізація Telegram і /new Design
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Інтервал автооновлення: 60 с · Наступне через {secondsLeft} с · Постів у базі:{' '}
              <span className="font-tabular font-semibold text-[var(--ink)]">
                {telegramPosts.length}
              </span>
            </p>
          </div>
          <button
            type="button"
            disabled={telegramSyncing}
            onClick={handleSync}
            className="min-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${telegramSyncing ? 'animate-spin' : ''}`} />
            <span>{telegramSyncing ? 'Оновлення...' : 'Синхронізувати'}</span>
          </button>
        </div>

        {telegramStatus.configured && (
          <div className="rounded-2xl border border-[var(--ok)]/40 bg-[var(--ok)]/10 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink)]">
                <CheckCircle2 className="w-5 h-5 text-[var(--ok)] shrink-0" />
                <span>
                  Підключено: {telegramStatus.channelTitle || 'Telegram-канал'}
                </span>
                {telegramStatus.channelUsername && (
                  <span className="font-mono text-xs font-semibold text-[var(--ink-secondary)]">
                    @{telegramStatus.channelUsername}
                  </span>
                )}
              </div>
              {telegramStatus.channelUsername && (
                <a
                  href={`https://t.me/${telegramStatus.channelUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs shrink-0"
                >
                  <span>Відкрити канал</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {telegramPosts.length === 0 && (
              <div className="text-xs text-[var(--ink-secondary)] leading-relaxed space-y-1 pt-1 border-t border-[var(--ok)]/25">
                <p className="font-semibold text-[var(--ink)]">
                  Чому зараз 0 постів? Telegram Bot API передає лише нові повідомлення після підключення бота.
                </p>
                <ol className="list-decimal list-inside space-y-0.5 text-[var(--ink-muted)]">
                  <li>
                    Опублікуйте будь-який новий пост у каналі — він з’явиться тут автоматично через 60 секунд.
                  </li>
                  <li>
                    Або перешліть старі пости з каналу в особистий чат вашому боту зі свого адмін-акаунта Telegram.
                  </li>
                  <li>
                    Для всіх минулих сезонів (<strong>STARVISION 01–09</strong>) завантажте <code className="font-mono text-[var(--ink)]">result.json</code> у блоці нижче.
                  </li>
                </ol>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {checks.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5 space-y-1"
            >
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[var(--ink)]">
                {item.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-[var(--ok)] shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-[var(--warn)] shrink-0" />
                )}
                <span className="break-all">{item.label}</span>
              </div>
              <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">{item.hint}</p>
            </div>
          ))}
        </div>

        {telegramStatus.lastSyncMessage && (
          <p className="text-xs text-[var(--ink-secondary)]">
            Останній статус: <strong className="text-[var(--ink)]">{telegramStatus.lastSyncMessage}</strong>
          </p>
        )}
      </div>

      {/* Automatic song import from Telegram */}
      <div className="min-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
              <Music className="w-4 h-4 text-[var(--accent)]" />
              Автододавання пісень із Telegram
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Розпізнано треків: <strong className="text-[var(--ink)] font-tabular">{telegramSongs.length}</strong> · Нових:{' '}
              <strong className="text-[var(--ink)] font-tabular">{unimportedSongs.length}</strong>
            </p>
          </div>
          {unimportedSongs.length > 0 && (
            <button
              type="button"
              disabled={importing}
              onClick={() => handleImportSongs(unimportedSongs)}
              className="min-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{importing ? 'Додавання...' : `Додати всі нові (${unimportedSongs.length})`}</span>
            </button>
          )}
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoImportSongs}
            onChange={(e) => setAutoImportSongs(e.target.checked)}
            className="mt-0.5 accent-[var(--accent)] w-4 h-4 cursor-pointer"
          />
          <span className="text-xs text-[var(--ink-secondary)] leading-relaxed">
            <strong className="text-[var(--ink)]">Автоматично додавати нові пісні в конкурс</strong> під час синхронізації (коли ви увійшли як адмін). Існуючі країни, куратори та голоси ніколи не перезаписуються.
          </span>
        </label>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[11px] text-[var(--ink-muted)] space-y-1.5 leading-relaxed">
          <div className="font-semibold text-[var(--ink-secondary)]">
            Як додати нового учасника з каналу (обов’язково тег <code className="font-mono text-[var(--accent)]">#newcountry</code>):
          </div>
          <div>
            • Тільки тегами:{' '}
            <code className="font-mono text-[var(--ink)]">#newcountry #Україна #Артист #Назва_пісні</code>
          </div>
          <div>
            • Або з підписами:{' '}
            <code className="font-mono text-[var(--ink)]">#newcountry</code> +{' '}
            <code className="font-mono text-[var(--ink)]">Країна: ... / Артист: ... / Пісня: ...</code>
          </div>
          <div>
            • Або <code className="font-mono text-[var(--ink)]">#newcountry</code> + аудіофайл чи рядок{' '}
            <code className="font-mono text-[var(--ink)]">🇺🇦 Україна — Артист - Назва пісні</code>
          </div>
          <div className="text-[10.5px] opacity-85">
            Звичайні новини, оголошення та голосування без тега <code className="font-mono">#newcountry</code> НЕ додаються як нові учасники.
          </div>
        </div>

        {telegramSongs.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">
            Поки немає постів із тегом <code className="font-mono text-[var(--ink)]">#newcountry</code>. Опублікуйте заявку учасника з цим тегом у каналі Telegram — вона автоматично з’явиться тут.
          </p>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
            {telegramSongs.map((song) => {
              const existingCountry = findContestCountryForSong(song);
              return (
                <div
                  key={song.id}
                  className="p-3.5 flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {song.countryCode && song.countryCode !== 'XX' ? (
                        <CountryFlag code={song.countryCode} size="sm" />
                      ) : (
                        <Music className="w-4 h-4 text-[var(--accent)] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--ink)] truncate">
                          {song.artist} — «{song.songTitle}»
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                          {song.countryNameUk || song.countryCode} · {song.duration || '03:00'}
                          {song.season ? ` · ${song.season}` : ''}
                          {song.year ? ` (${song.year})` : ''}
                        </div>
                      </div>
                    </div>

                    {existingCountry ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ok)]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>У конкурсі</span>
                        </span>
                        <button
                          type="button"
                          disabled={deletingCountry}
                          onClick={() => setCountryToDelete(existingCountry)}
                          className="min-btn-danger inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          title={`Видалити країну ${existingCountry.nameUk}`}
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Видалити</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={importing}
                        onClick={() => handleImportSongs([song])}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] cursor-pointer shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Додати</span>
                      </button>
                    )}
                  </div>

                  {song.audioProxyUrl && (
                    <audio controls preload="none" src={song.audioProxyUrl} className="w-full h-8" />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Quick country deletion list for current contest */}
        <div className="pt-3 border-t border-[var(--border)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[var(--ink)]">
                Країни в поточному конкурсі ({countries.length})
              </h4>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Якщо країна додалася випадково — видаліть її тут із підтвердженням.
              </p>
            </div>
            {countries.length > 5 && (
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={countrySearch}
                  onChange={(e) => setCountrySearch(e.target.value)}
                  placeholder="Пошук країни чи артиста..."
                  className="min-input w-full pl-8 pr-3 py-1.5 text-[11px]"
                />
              </div>
            )}
          </div>

          {countries.length === 0 ? (
            <p className="text-[11px] text-[var(--ink-muted)]">
              Поки у поточному конкурсі немає доданих країн.
            </p>
          ) : filteredContestCountries.length === 0 ? (
            <p className="text-[11px] text-[var(--ink-muted)]">
              За запитом нічого не знайдено.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] max-h-72 overflow-y-auto min-scroll">
              {filteredContestCountries.map((country) => (
                <div
                  key={country.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-tabular text-[11px] text-[var(--ink-muted)] w-5 text-right shrink-0">
                      {country.runningOrder || '—'}
                    </span>
                    <CountryFlag code={country.code} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--ink)] truncate">
                        {country.nameUk}
                        {!country.active && (
                          <span className="ml-1.5 text-[10px] font-normal text-[var(--warn)]">
                            (прихована)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] truncate">
                        {country.artist} — «{country.songTitle}»
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={deletingCountry}
                    onClick={() => setCountryToDelete(country)}
                    className="min-btn-danger inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
                    title={`Видалити ${country.nameUk}`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Видалити</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Past Seasons Full Channel History Importer */}
      <div className="min-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
              <Archive className="w-4 h-4 text-[var(--accent)]" />
              Перенесення пісень із минулих сезонів і виправлення архіву
            </h3>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5 leading-relaxed">
              Нові пости публічного каналу синхронізуються автоматично й дублюються у <strong>Firebase Firestore</strong> (тому не зникають на Vercel). Щоб перенести <strong>100% усіх минулих сезонів</strong> із точними балами, завантажте <code className="font-mono text-[var(--ink)]">result.json</code>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {telegramArchivesCount > 0 && (
              <button
                type="button"
                disabled={clearingTgArchives}
                onClick={() => setConfirmClearTgArchives(true)}
                className="min-btn-danger inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Очистити Telegram-архів ({telegramArchivesCount})</span>
              </button>
            )}
            {archives.length > 0 && (
              <button
                type="button"
                disabled={repairingArchives}
                onClick={() => setConfirmRepairOpen(true)}
                className="min-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>{repairingArchives ? 'Виправлення...' : 'Виправити країни в архіві'}</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleExportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="min-btn-secondary inline-flex items-center gap-2 px-3.5 py-2 text-xs cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{showPasteBox ? 'Сховати текст' : 'Вставити текст'}</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Обрати result.json</span>
            </button>
          </div>
        </div>

        {showPasteBox && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-2.5">
            <div className="text-xs font-bold text-[var(--ink)]">
              Швидкий імпорт із вставленого тексту (один або всі сезони одразу)
            </div>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={6}
              placeholder={'ALL PARTICIPANTS STARVISION 04\n1.🇧🇬 Holy Moly - Shot a Friend\n2.🇺🇦 ROXOLANA - Червона і сумна\n...\nResults STARVISION 04\n🥇Чехія — 306 балів\n🥈Болгарія — 210 балів'}
              className="min-input w-full px-3 py-2 text-xs font-mono leading-relaxed"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--ink-muted)]">
                Працює навіть якщо вставити кілька сезонів разом або без переносів рядків.
              </span>
              <button
                type="button"
                onClick={handleParsePastedText}
                className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs cursor-pointer"
              >
                <span>Розпізнати й перевірити</span>
              </button>
            </div>
          </div>
        )}

        {confirmClearTgArchives && (
          <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 space-y-3">
            <p className="text-xs font-bold text-[var(--danger)] leading-relaxed">
              Ви точно хочете видалити всі архіви з Telegram ({telegramArchivesCount})?
            </p>
            <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
              Будуть видалені <strong>виключно</strong> сезони, імпортовані з Telegram. Вручну додані й проведені на сайті сезони ({nonTelegramArchivesCount}) залишаться повністю недоторканими.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={clearingTgArchives}
                onClick={handleClearTelegramArchives}
                className="min-btn-danger px-4 py-1.5 text-xs font-bold cursor-pointer"
              >
                {clearingTgArchives ? 'Видалення...' : 'Так, видалити'}
              </button>
              <button
                type="button"
                disabled={clearingTgArchives}
                onClick={() => setConfirmClearTgArchives(false)}
                className="min-btn-secondary px-4 py-1.5 text-xs cursor-pointer"
              >
                Скасувати
              </button>
            </div>
          </div>
        )}

        <ol className="text-[11px] text-[var(--ink-muted)] list-decimal list-inside space-y-1 leading-relaxed">
          <li>Відкрийте канал у <strong>Telegram Desktop</strong> → меню <strong>⋮</strong> → <strong>Експорт історії чату</strong>.</li>
          <li>Оберіть формат <strong>JSON</strong> (медіа завантажувати не обов’язково) та натисніть «Експортувати».</li>
          <li>Завантажте створений файл <code className="font-mono text-[var(--ink)]">result.json</code> вище — обробка відбувається локально у браузері, а в базу пишуться лише дозволені адміну архіви.</li>
        </ol>

        {exportPreview && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5 text-xs text-[var(--ink)]">
                <div>
                  <strong>{exportPreview.channelName}</strong> · повідомлень:{' '}
                  <span className="font-tabular">{exportPreview.totalMessages}</span> · розпізнано:{' '}
                  <strong className="font-tabular text-[var(--accent)]">{exportPreview.songs.length}</strong>
                  {' '}· сезонів:{' '}
                  <strong className="font-tabular">{exportPreview.seasonGroups.length}</strong>
                </div>
                <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                  Відсіяно сміття й оголошень: <strong>{exportPreview.skippedMessages}</strong>{' '}
                  (сервісних: {exportPreview.skippedBreakdown.service}, опитувань:{' '}
                  {exportPreview.skippedBreakdown.polls}, оголошень/флуду:{' '}
                  {exportPreview.skippedBreakdown.noise}, без формату треку:{' '}
                  {exportPreview.skippedBreakdown.unmatched})
                </div>
              </div>
              {exportPreview.songs.length > 0 && (
                <button
                  type="button"
                  disabled={exportImporting || selectedSeasonKeys.size === 0}
                  onClick={handleCommitExport}
                  className="min-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer disabled:opacity-50"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>
                    {exportImporting
                      ? 'Перенесення...'
                      : `Імпортувати обрані сезони (${selectedSeasonKeys.size})`}
                  </span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[11px] text-[var(--ink-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={updateExistingArchives}
                  onChange={(e) => setUpdateExistingArchives(e.target.checked)}
                  className="accent-[var(--accent)] w-3.5 h-3.5 cursor-pointer"
                />
                <span>Оновлювати вже імпортовані Telegram-сезони (STARVISION 01–09)</span>
              </label>
              {exportPreview.seasonGroups.length > 1 && (
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedSeasonKeys(new Set(exportPreview.seasonGroups.map((g) => g.key)))
                    }
                    className="text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Обрати всі
                  </button>
                  <span className="text-[var(--ink-muted)]">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSeasonKeys(new Set())}
                    className="text-[var(--ink-muted)] hover:underline cursor-pointer"
                  >
                    Зняти всі
                  </button>
                </div>
              )}
            </div>

            {exportPreview.seasonGroups.length > 0 && (
              <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] max-h-96 overflow-y-auto min-scroll">
                {exportPreview.seasonGroups.map((group) => {
                  const withPoints = group.songs.filter((s) => (s.points ?? 0) > 0 || s.rank !== undefined).length;
                  const checked = selectedSeasonKeys.has(group.key);
                  const expanded = expandedSeasonKey === group.key;
                  return (
                    <div key={group.key} className="px-3.5 py-2.5 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedSeasonKeys((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(group.key);
                                else next.delete(group.key);
                                return next;
                              });
                            }}
                            className="mt-0.5 accent-[var(--accent)] w-4 h-4 cursor-pointer shrink-0"
                            aria-label={`Обрати ${group.label}`}
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-[var(--ink)]">
                              {group.label}{' '}
                              <span className="font-tabular font-normal text-[var(--ink-muted)]">
                                ({group.year})
                              </span>
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)] truncate">
                              {group.songs
                                .slice(0, 3)
                                .map(
                                  (s) =>
                                    `${s.countryNameUk}: ${s.artist} — «${s.songTitle}»${
                                      s.points ? ` (${s.points})` : ''
                                    }`
                                )
                                .join(' · ')}
                              {group.songs.length > 3 ? ' …' : ''}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right">
                            <div className="font-tabular font-bold text-[var(--accent)]">
                              {group.songs.length} уч.
                            </div>
                            {withPoints > 0 ? (
                              <div className="text-[10px] font-tabular text-[var(--ok)]">
                                {withPoints} з балами
                              </div>
                            ) : (
                              <div className="text-[10px] font-tabular text-[var(--warn)]">
                                без результатів
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSeasonKey(expanded ? null : group.key)
                            }
                            className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                            title={expanded ? 'Згорнути список' : 'Переглянути записи'}
                            aria-label={expanded ? 'Згорнути список' : 'Переглянути записи'}
                          >
                            {expanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="ml-6 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] max-h-56 overflow-y-auto min-scroll">
                          {group.songs.map((s) => (
                            <div
                              key={s.id}
                              className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-tabular font-bold text-[var(--ink-muted)] w-5 text-right shrink-0">
                                  {s.rank ? `#${s.rank}` : '—'}
                                </span>
                                {s.countryCode && s.countryCode !== 'XX' && (
                                  <CountryFlag code={s.countryCode} size="sm" />
                                )}
                                <span className="font-semibold text-[var(--ink)] shrink-0">
                                  {s.countryNameUk}
                                </span>
                                <span className="text-[var(--ink-muted)] truncate">
                                  {s.artist} — «{s.songTitle}»
                                </span>
                              </div>
                              <span className="font-tabular font-semibold text-[var(--accent)] shrink-0">
                                {s.points !== undefined ? `${s.points} б.` : ''}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-[11px] text-[var(--ink-secondary)] leading-relaxed">
          <strong className="text-[var(--ink)]">Збереження після оновлень на GitHub / Vercel:</strong> усі імпортовані сезони (STARVISION 01–09), учасники, результати, країни, ролі й заборони журі зберігаються постійно у хмарній базі <strong>Firebase Firestore</strong>. Коли ви пушите оновлення в GitHub і Vercel перезбирає сайт, усі дані залишаються на місці. Токен бота додається лише у змінні середовища сервера (Vercel / Node.js).
        </div>
      </div>

      {/* Active /new Design */}
      <div className="min-card p-5 space-y-4">
        <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
          <Palette className="w-4 h-4 text-[var(--accent)]" />
          Активний дизайн із Telegram (/new Design)
        </h3>

        {telegramDesign?.active ? (
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <img
              src={telegramDesign.imageUrl}
              alt="Поточний дизайн із Telegram"
              className="w-full sm:w-44 h-32 rounded-2xl object-cover border border-[var(--border)]"
            />
            <div className="space-y-2 text-xs">
              <div className="font-display text-sm font-bold text-[var(--ink)]">
                Версія v{telegramDesign.version}
              </div>
              <p className="text-[var(--ink-secondary)]">
                {telegramDesign.caption || 'Застосовано через адміністративну команду /new Design.'}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {telegramDesign.palette.swatches.map((hex) => (
                  <div
                    key={hex}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] font-mono text-[11px]"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-black/15"
                      style={{ backgroundColor: hex }}
                    />
                    <span>{hex}</span>
                  </div>
                ))}
              </div>
              <div className="text-[var(--ink-muted)] font-tabular">
                Режим: {telegramDesign.palette.themeSurfaceMode === 'dark' ? 'Темний' : 'Світлий'} · ID
                адміна: {telegramDesign.updatedByTelegramId}
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            Дизайн із Telegram ще не завантажено. Надішліть своєму боту фото (PNG або JPG) із підписом{' '}
            <code className="font-mono text-[var(--ink)] px-1.5 py-0.5 rounded bg-[var(--surface-muted)]">
              /new Design
            </code>{' '}
            із вашого адміністративного Telegram-акаунта — сервер збереже зображення, витягне кольорову палітру й автоматично застосує оформлення на сайті.
          </p>
        )}

        {telegramDesignHistory.length > 1 && (
          <div className="pt-3 border-t border-[var(--border)] space-y-2">
            <div className="text-xs font-semibold text-[var(--ink-secondary)]">
              Історія застосованих дизайнів
            </div>
            <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]">
              {telegramDesignHistory.slice(0, 6).map((item) => (
                <div
                  key={item.version}
                  className="px-3.5 py-2 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-tabular font-bold text-[var(--ink)]">v{item.version}</span>
                    <span className="truncate text-[var(--ink-secondary)]">
                      {item.caption || 'Без підпису'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {item.palette.swatches.slice(0, 4).map((hex) => (
                      <span
                        key={hex}
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Security & Setup Guide */}
      <div className="min-card p-5 space-y-3 text-xs text-[var(--ink-secondary)] leading-relaxed">
        <h3 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--ok)]" />
          Безпечне налаштування змінних середовища (тільки сервер)
        </h3>
        <ol className="list-decimal list-inside space-y-1.5">
          <li>
            Створіть бота через <strong>@BotFather</strong> і додайте його адміністратором вашого каналу.
          </li>
          <li>
            Один раз у <strong>Vercel → Settings → Environment Variables</strong> (або на іншому сервері; ніколи не у файлах <code className="font-mono">VITE_*</code>!) задайте:{' '}
            <code className="font-mono text-[var(--ink)]">TELEGRAM_BOT_TOKEN</code>,{' '}
            <code className="font-mono text-[var(--ink)]">TELEGRAM_CHANNEL_ID</code>,{' '}
            <code className="font-mono text-[var(--ink)]">TELEGRAM_ADMIN_USER_ID</code> та за бажанням{' '}
            <code className="font-mono text-[var(--ink)]">TELEGRAM_WEBHOOK_SECRET</code> — після цього кожне оновлення через GitHub зберігатиме прив’язку.
          </li>
          <li>
            За замовчуванням працює безпечний polling кожні 60 секунд. Для миттєвого webhook надішліть{' '}
            <code className="font-mono text-[var(--ink)]">setWebhook</code> на адресу{' '}
            <code className="font-mono text-[var(--ink)]">
              {typeof window !== 'undefined' ? window.location.origin : ''}/api/telegram/webhook
            </code>{' '}
            і встановіть <code className="font-mono text-[var(--ink)]">TELEGRAM_POLLING_ENABLED=false</code>.
          </li>
          <li>
            Усі медіафайли проксіюються через серверний маршрут — токен бота ніколи не передається у браузер.
          </li>
        </ol>
      </div>

      <ConfirmActionModal
        open={confirmRepairOpen}
        title="Ви точно хочете це зробити?"
        description="Система перевірить усі архівні сезони, поточних учасників і профілі країн та оновить коди й назви країн, де знайде розбіжності."
        confirmLabel="Так, виправити країни"
        busy={repairingArchives}
        onCancel={() => setConfirmRepairOpen(false)}
        onConfirm={async () => {
          setRepairingArchives(true);
          try {
            const res = await repairAllArchivesAndCountries({
              archives,
              countries,
              countryHistories,
            });
            const total = res.updatedArchives + res.updatedCountries + res.updatedHistories;
            notify(
              total > 0 ? 'success' : 'info',
              total > 0 ? 'Країни в архіві виправлено' : 'Усе вже в порядку',
              total > 0
                ? `Оновлено сезонів в архіві: ${res.updatedArchives}, учасників: ${res.updatedCountries}, профілів: ${res.updatedHistories}.`
                : 'Усі коди та назви країн уже розпізнані коректно.'
            );
            setConfirmRepairOpen(false);
          } catch (err) {
            notify(
              'error',
              'Помилка виправлення',
              err instanceof Error ? err.message : 'Спробуйте ще раз.'
            );
          } finally {
            setRepairingArchives(false);
          }
        }}
      />
      <ConfirmActionModal
        open={Boolean(countryToDelete)}
        tone="danger"
        title="Ви точно хочете видалити цю країну?"
        description={
          countryToDelete
            ? `Країну «${countryToDelete.nameUk}» (${countryToDelete.artist} — «${countryToDelete.songTitle}») буде видалено з поточного конкурсу. Цю дію не можна скасувати.`
            : ''
        }
        confirmLabel="Так, видалити"
        cancelLabel="Скасувати"
        busy={deletingCountry}
        onCancel={() => {
          if (!deletingCountry) setCountryToDelete(null);
        }}
        onConfirm={handleConfirmDeleteCountry}
      />
    </div>
  );
}
