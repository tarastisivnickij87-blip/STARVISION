import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ExternalLink,
  Music,
  Palette,
  Plus,
  Radio,
  RefreshCw,
  ShieldCheck,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { repairAllArchivesAndCountries } from '../../lib/firestoreService';
import { TelegramDetectedSong } from '../../lib/telegramClient';
import {
  parseTelegramDesktopExport,
  TelegramExportParseResult,
} from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';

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
    refreshTelegramFeed,
  } = useFirebase();

  const [importing, setImporting] = useState(false);
  const [exportPreview, setExportPreview] = useState<TelegramExportParseResult | null>(null);
  const [exportImporting, setExportImporting] = useState(false);
  const [repairingArchives, setRepairingArchives] = useState(false);
  const [updateExistingArchives, setUpdateExistingArchives] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
      if (result.songs.length === 0) {
        notify(
          'info',
          'Пісень не знайдено',
          `Проскановано ${result.totalMessages} повідомлень, але жодного треку у підтримуваних форматах не виявлено.`
        );
      } else {
        notify(
          'success',
          'Історію проскановано',
          `Знайдено ${result.songs.length} пісень у ${result.seasonGroups.length} групах сезонів.`
        );
      }
    } catch (err) {
      setExportPreview(null);
      notify(
        'error',
        'Помилка читання файлу',
        err instanceof Error ? err.message : 'Оберіть коректний файл result.json із Telegram Desktop.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCommitExport = async () => {
    if (!exportPreview || exportPreview.songs.length === 0) return;
    setExportImporting(true);
    try {
      const archiveRes = await importPastSeasonSongs(exportPreview.songs, {
        updateExisting: updateExistingArchives,
      });
      const unsorted = exportPreview.songs.filter((s) => !s.season && !s.year);
      const currentAdded = unsorted.length > 0 ? await importTelegramSongs(unsorted) : 0;
      notify(
        'success',
        'Перенесення завершено',
        `Оновлено/додано сезонів STARVISION: ${archiveRes.editions} (учасників: ${archiveRes.songs})${
          currentAdded > 0 ? `, у поточний сезон: ${currentAdded}` : ''
        }. Дані назавжди збережені у Firebase і не зникають після оновлень на GitHub/Vercel.`
      );
      setExportPreview(null);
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

  const isSongInContest = useMemo(() => {
    const codes = new Set(countries.map((c) => c.code.toUpperCase()));
    const tracks = new Set(
      countries.map((c) => `${c.artist.trim().toLowerCase()}::${c.songTitle.trim().toLowerCase()}`)
    );
    return (song: TelegramDetectedSong) => {
      const code = (song.countryCode || '').trim().toUpperCase();
      if (code && code !== 'XX' && codes.has(code)) return true;
      const key = `${song.artist.trim().toLowerCase()}::${song.songTitle.trim().toLowerCase()}`;
      return tracks.has(key);
    };
  }, [countries]);

  const unimportedSongs = useMemo(
    () => telegramSongs.filter((s) => !isSongInContest(s)),
    [telegramSongs, isSongInContest]
  );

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
              const added = isSongInContest(song);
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

                    {added ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ok)] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>У конкурсі</span>
                      </span>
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
            {archives.length > 0 && (
              <button
                type="button"
                disabled={repairingArchives}
                onClick={async () => {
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
              onClick={() => fileInputRef.current?.click()}
              className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Обрати result.json</span>
            </button>
          </div>
        </div>

        <ol className="text-[11px] text-[var(--ink-muted)] list-decimal list-inside space-y-1 leading-relaxed">
          <li>Відкрийте канал у <strong>Telegram Desktop</strong> → меню <strong>⋮</strong> → <strong>Експорт історії чату</strong>.</li>
          <li>Оберіть формат <strong>JSON</strong> (медіа завантажувати не обов’язково) та натисніть «Експортувати».</li>
          <li>Завантажте створений файл <code className="font-mono text-[var(--ink)]">result.json</code> вище — обробка відбувається локально у браузері, а в базу пишуться лише дозволені адміну архіви.</li>
        </ol>

        {exportPreview && (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-[var(--ink)]">
                <strong>{exportPreview.channelName}</strong> · повідомлень:{' '}
                <span className="font-tabular">{exportPreview.totalMessages}</span> · знайдено пісень:{' '}
                <strong className="font-tabular text-[var(--accent)]">{exportPreview.songs.length}</strong>
                {' '}· сезонів:{' '}
                <strong className="font-tabular">{exportPreview.seasonGroups.length}</strong>
              </div>
              {exportPreview.songs.length > 0 && (
                <button
                  type="button"
                  disabled={exportImporting}
                  onClick={handleCommitExport}
                  className="min-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>{exportImporting ? 'Перенесення...' : 'Імпортувати всі сезони STARVISION'}</span>
                </button>
              )}
            </div>

            <label className="flex items-center gap-2 text-[11px] text-[var(--ink-secondary)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={updateExistingArchives}
                onChange={(e) => setUpdateExistingArchives(e.target.checked)}
                className="accent-[var(--accent)] w-3.5 h-3.5 cursor-pointer"
              />
              <span>Оновлювати вже імпортовані Telegram-сезони (STARVISION 01–09), щоб підтягнути нові результати та бали</span>
            </label>

            {exportPreview.seasonGroups.length > 0 && (
              <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--glass-bg)] max-h-72 overflow-y-auto min-scroll">
                {exportPreview.seasonGroups.map((group) => {
                  const withPoints = group.songs.filter((s) => (s.points ?? 0) > 0 || s.rank !== undefined).length;
                  return (
                    <div key={group.key} className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <div className="font-bold text-[var(--ink)]">
                          {group.label} <span className="font-tabular font-normal text-[var(--ink-muted)]">({group.year})</span>
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] truncate">
                          {group.songs
                            .slice(0, 4)
                            .map((s) => `${s.countryNameUk}: ${s.artist} — «${s.songTitle}»${s.points ? ` (${s.points})` : ''}`)
                            .join(' · ')}
                          {group.songs.length > 4 ? ' …' : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-tabular font-bold text-[var(--accent)]">
                          {group.songs.length} уч.
                        </div>
                        {withPoints > 0 && (
                          <div className="text-[10px] font-tabular text-[var(--ok)]">
                            {withPoints} з балами
                          </div>
                        )}
                      </div>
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
    </div>
  );
}
