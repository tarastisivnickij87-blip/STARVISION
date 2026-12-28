import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Clock,
  Copy,
  Flag,
  Lock,
  Palette,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Settings,
  ShieldAlert,
  Ticket,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  adminDeleteComplaint,
  adminDeleteUser,
  adminRespondComplaint,
  adminUpdateUserRole,
  archiveCurrentResults,
  deleteArchive,
  deleteVotingCode,
  fetchUsersPrivateEmails,
  fetchVotingCodesList,
  generateVotingCodes,
  initializeCoreDatabase,
  removeCountry,
  resetVotes,
  saveContestConfig,
  saveCountry,
  saveThemeConfig,
  seedStarterCountries,
  toggleJuryBallotLock,
  toggleVotingCodeRevoked,
} from '../../lib/firestoreService';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { THEME_PRESETS } from '../../lib/themes';
import {
  AppUserRole,
  ComplaintStatus,
  computeFirestoreLeaderboard,
  FirestoreCountry,
  FirestoreVotingCode,
  formatTimestamp,
  UserPublicProfile,
} from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { AdminTelegramTab } from './AdminTelegramTab';
import { ThemeStudio } from './ThemeStudio';

export type AdminSection =
  | 'users'
  | 'complaints'
  | 'countries'
  | 'theme'
  | 'telegram'
  | 'settings'
  | 'codes'
  | 'archive';

interface AdminPanelViewProps {
  initialSection?: AdminSection;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const ROLE_LABELS: Record<AppUserRole, string> = {
  participant: 'Учасник',
  curator: 'Куратор',
  jury: 'Журі',
  admin: 'Адмін',
};

const COMPLAINT_STATUS_LABELS: Record<ComplaintStatus, string> = {
  new: 'Нова',
  in_review: 'На розгляді',
  resolved: 'Вирішено',
  rejected: 'Відхилено',
};

export function AdminPanelView({
  initialSection = 'users',
  onSignIn,
  notify,
}: AdminPanelViewProps) {
  const {
    user,
    isAdmin,
    config,
    configExists,
    countries,
    juryVotes,
    teleVotes,
    complaints,
    newComplaintsCount,
    directoryUsers,
    archives,
    activeTheme,
  } = useFirebase();

  const [section, setSection] = useState<AdminSection>(initialSection);
  const [saving, setSaving] = useState(false);
  const countryFormRef = useRef<HTMLFormElement | null>(null);
  const userFormRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [emailsMap, setEmailsMap] = useState<Record<string, string>>({});
  const [editingUser, setEditingUser] = useState<UserPublicProfile | null>(null);
  const [userDraft, setUserDraft] = useState<{
    role: AppUserRole;
    assignedCountryIds: string[];
    blockedCountryIds: string[];
    active: boolean;
    notes: string;
  }>({ role: 'participant', assignedCountryIds: [], blockedCountryIds: [], active: true, notes: '' });

  const [cmpFilter, setCmpFilter] = useState<'all' | ComplaintStatus>('all');
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { status: ComplaintStatus; reply: string }>
  >({});

  const [editingCountryId, setEditingCountryId] = useState<string | null>(null);
  const [countryForm, setCountryForm] = useState({
    code: '',
    nameUk: '',
    nameEn: '',
    artist: '',
    nickname: '',
    songTitle: '',
    duration: '03:00',
    runningOrder: 1,
    performanceInfoUk: '',
    curatorUid: '',
  });

  const [confirmDeleteUserUid, setConfirmDeleteUserUid] = useState<string | null>(null);
  const [confirmDeleteCountryId, setConfirmDeleteCountryId] = useState<string | null>(null);
  const [confirmDeleteArchiveId, setConfirmDeleteArchiveId] = useState<string | null>(null);

  const [settingsDraft, setSettingsDraft] = useState({
    contestName: config.contestName,
    mainTitle: config.mainTitle,
    slogan: config.slogan,
    hostCity: config.hostCity,
    hostCountry: config.hostCountry,
    hostCountryCode: config.hostCountryCode,
    contestYear: config.contestYear,
    headerNote: config.headerNote,
    footerText: config.footerText,
    juryOpen: config.juryOpen,
    teleOpen: config.teleOpen,
    juryDeadline: config.juryDeadline,
    teleDeadline: config.teleDeadline,
    juryPointsStr: config.juryPoints.join(', '),
    teleTotalPoints: config.teleTotalPoints,
    teleCountryCount: config.teleCountryCount,
    teleMode: config.teleMode,
    teleFixedStr: config.teleFixedDistribution.join(', '),
    teleRestrictOwnCountry: config.teleRestrictOwnCountry,
    resultsPublic: config.resultsPublic,
    countdownEnabled: Boolean(config.countdownEnabled),
    countdownTitle: config.countdownTitle || 'Фінал конкурсу',
    countdownTarget: config.countdownTarget || '',
    countdownFinishedText: config.countdownFinishedText || 'Подія вже триває або розпочалась!',
  });

  useEffect(() => {
    setSettingsDraft({
      contestName: config.contestName,
      mainTitle: config.mainTitle,
      slogan: config.slogan,
      hostCity: config.hostCity,
      hostCountry: config.hostCountry,
      hostCountryCode: config.hostCountryCode,
      contestYear: config.contestYear,
      headerNote: config.headerNote,
      footerText: config.footerText,
      juryOpen: config.juryOpen,
      teleOpen: config.teleOpen,
      juryDeadline: config.juryDeadline,
      teleDeadline: config.teleDeadline,
      juryPointsStr: config.juryPoints.join(', '),
      teleTotalPoints: config.teleTotalPoints,
      teleCountryCount: config.teleCountryCount,
      teleMode: config.teleMode,
      teleFixedStr: config.teleFixedDistribution.join(', '),
      teleRestrictOwnCountry: config.teleRestrictOwnCountry,
      resultsPublic: config.resultsPublic,
      countdownEnabled: Boolean(config.countdownEnabled),
      countdownTitle: config.countdownTitle || 'Фінал конкурсу',
      countdownTarget: config.countdownTarget || '',
      countdownFinishedText: config.countdownFinishedText || 'Подія вже триває або розпочалась!',
    });
  }, [config]);

  const [codes, setCodes] = useState<FirestoreVotingCode[]>([]);
  const [codeForm, setCodeForm] = useState({
    count: 5,
    label: 'Глядачі фіналу',
    homeCountryId: '',
    customCode: '',
  });
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [archiveTitle, setArchiveTitle] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    if (section === 'users') {
      fetchUsersPrivateEmails().then(setEmailsMap).catch(() => undefined);
    }
    if (section === 'codes') {
      fetchVotingCodesList().then(setCodes).catch(() => undefined);
    }
  }, [isAdmin, section]);

  const filteredComplaints = useMemo(
    () =>
      cmpFilter === 'all' ? complaints : complaints.filter((c) => c.status === cmpFilter),
    [complaints, cmpFilter]
  );

  const curatorsList = useMemo(
    () => directoryUsers.filter((u) => u.role === 'curator' || u.role === 'admin'),
    [directoryUsers]
  );

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center">
        <div className="min-card p-8 space-y-4">
          <Lock className="w-8 h-8 text-[var(--accent)] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">
            Панель адміністратора
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Увійдіть через Google-акаунт адміністратора, щоб керувати кураторами, скаргами, дизайном, новинами та налаштуваннями конкурсу.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="min-btn-primary rounded-lg px-5 py-2.5 text-sm font-medium cursor-pointer"
          >
            Увійти через Google
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center">
        <div className="min-card p-8 space-y-3">
          <ShieldAlert className="w-8 h-8 text-[var(--danger)] mx-auto" />
          <h1 className="font-display text-xl font-bold text-[var(--ink)]">Доступ обмежено</h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Цей розділ доступний лише адміністратору конкурсу. Якщо ви хочете стати куратором, повідомте адміністратора — ваш акаунт вже є у списку підключених користувачів.
          </p>
        </div>
      </div>
    );
  }

  const startEditUser = (u: UserPublicProfile) => {
    setEditingUser(u);
    setUserDraft({
      role: u.role,
      assignedCountryIds: [...(u.assignedCountryIds || [])],
      blockedCountryIds: [...(u.blockedCountryIds || [])],
      active: u.active,
      notes: u.notes || '',
    });
    window.requestAnimationFrame(() => {
      userFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleSaveUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSaving(true);
    try {
      await adminUpdateUserRole(editingUser.uid, userDraft);
      notify(
        'success',
        'Роль збережено',
        `${editingUser.displayName} тепер: ${ROLE_LABELS[userDraft.role]}.`
      );
      setEditingUser(null);
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося оновити користувача.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    const parsedJury = settingsDraft.juryPointsStr
      .split(',')
      .map((s) => Math.floor(Number(s.trim())))
      .filter((n) => Number.isFinite(n) && n > 0);
    const parsedTele = settingsDraft.teleFixedStr
      .split(',')
      .map((s) => Math.floor(Number(s.trim())))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (parsedJury.length === 0) {
      notify('validation', 'Невірна шкала журі', 'Вкажіть додатні числа через кому.');
      return;
    }

    setSaving(true);
    try {
      await saveContestConfig({
        contestName: settingsDraft.contestName,
        mainTitle: settingsDraft.mainTitle,
        slogan: settingsDraft.slogan,
        hostCity: settingsDraft.hostCity,
        hostCountry: settingsDraft.hostCountry,
        hostCountryCode: settingsDraft.hostCountryCode,
        contestYear: settingsDraft.contestYear,
        headerNote: settingsDraft.headerNote,
        footerText: settingsDraft.footerText,
        juryOpen: settingsDraft.juryOpen,
        teleOpen: settingsDraft.teleOpen,
        juryDeadline: settingsDraft.juryDeadline,
        teleDeadline: settingsDraft.teleDeadline,
        juryPoints: parsedJury,
        teleTotalPoints: settingsDraft.teleTotalPoints,
        teleCountryCount: settingsDraft.teleCountryCount,
        teleMode: settingsDraft.teleMode,
        teleFixedDistribution: parsedTele.length > 0 ? parsedTele : config.teleFixedDistribution,
        teleRestrictOwnCountry: settingsDraft.teleRestrictOwnCountry,
        resultsPublic: settingsDraft.resultsPublic,
        countdownEnabled: settingsDraft.countdownEnabled,
        countdownTitle: settingsDraft.countdownTitle,
        countdownTarget: settingsDraft.countdownTarget,
        countdownFinishedText: settingsDraft.countdownFinishedText,
        seeded: true,
        ...activeTheme,
        festiveMode: false,
        snowEnabled: false,
        lightsEnabled: false,
        ornamentsEnabled: false,
      });
      notify(
        'success',
        'Налаштування збережено',
        'Усі зміни збережено постійно у хмарній базі даних.'
      );
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Спробуйте ще раз.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCountry = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = countryForm.code.trim().toUpperCase().replace(/[^A-Z]/g, '');
    if (cleanCode.length < 2 || cleanCode.length > 4) {
      notify('validation', 'Перевірте ISO-код', 'Код країни має містити 2–4 латинські літери (напр. UA, GB, SE).');
      return;
    }
    if (!countryForm.nameUk.trim() && !countryForm.nameEn.trim()) {
      notify('validation', 'Заповніть назву', 'Вкажіть назву країни.');
      return;
    }
    if (!countryForm.artist.trim() || !countryForm.songTitle.trim()) {
      notify('validation', 'Заповніть заявку', 'Вкажіть артиста та назву пісні.');
      return;
    }
    setSaving(true);
    try {
      await saveCountry({
        existingId: editingCountryId || undefined,
        id: editingCountryId || cleanCode.toLowerCase(),
        code: cleanCode,
        nameUk: countryForm.nameUk,
        nameEn: countryForm.nameEn || countryForm.nameUk,
        artist: countryForm.artist,
        nickname: countryForm.nickname || countryForm.artist,
        songTitle: countryForm.songTitle,
        duration: countryForm.duration,
        runningOrder: countryForm.runningOrder,
        performanceInfoUk: countryForm.performanceInfoUk,
        performanceInfo: countryForm.performanceInfoUk,
        curatorUid: countryForm.curatorUid,
        active: true,
      });
      notify('success', 'Збережено', editingCountryId ? 'Країну оновлено.' : 'Країну додано.');
      setEditingCountryId(null);
      setCountryForm({
        code: '',
        nameUk: '',
        nameEn: '',
        artist: '',
        nickname: '',
        songTitle: '',
        duration: '03:00',
        runningOrder: countries.length + 1,
        performanceInfoUk: '',
        curatorUid: '',
      });
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося зберегти країну.'
      );
    } finally {
      setSaving(false);
    }
  };

  const resetCountryForm = () => {
    setEditingCountryId(null);
    setCountryForm({
      code: '',
      nameUk: '',
      nameEn: '',
      artist: '',
      nickname: '',
      songTitle: '',
      duration: '03:00',
      runningOrder: countries.length + 1,
      performanceInfoUk: '',
      curatorUid: '',
    });
  };

  const editCountry = (c: FirestoreCountry) => {
    setEditingCountryId(c.id);
    setCountryForm({
      code: c.code,
      nameUk: c.nameUk,
      nameEn: c.nameEn,
      artist: c.artist,
      nickname: c.nickname,
      songTitle: c.songTitle,
      duration: c.duration,
      runningOrder: c.runningOrder,
      performanceInfoUk: c.performanceInfoUk,
      curatorUid: c.curatorUid || '',
    });
    window.requestAnimationFrame(() => {
      countryFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const handleGenerateCodes = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const created = await generateVotingCodes(codeForm);
      setCodeForm((prev) => ({ ...prev, customCode: '' }));
      notify('success', 'Створено коди', `Згенеровано ${created.length} код(ів).`);
      const fresh = await fetchVotingCodesList();
      setCodes(fresh);
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося створити коди.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    const { leaderboard, winner } = computeFirestoreLeaderboard(
      countries,
      juryVotes,
      teleVotes,
      config.juryPoints
    );
    if (!winner) {
      notify('validation', 'Немає голосів', 'Неможливо архівувати конкурс без жодного голосу.');
      return;
    }
    setSaving(true);
    try {
      await archiveCurrentResults({
        title: archiveTitle.trim() || `${config.contestName} — ${config.contestYear}`,
        contestName: config.contestName,
        contestYear: config.contestYear,
        hostCity: config.hostCity,
        hostCountry: config.hostCountry,
        winnerCountryId: winner.country.id,
        winnerCode: winner.country.code,
        winnerNameUk: winner.country.nameUk,
        winnerNameEn: winner.country.nameEn,
        winnerArtist: winner.country.artist,
        winnerSong: winner.country.songTitle,
        winnerTotalPoints: winner.totalPoints,
        standings: leaderboard.map((r) => ({
          rank: r.rank,
          countryId: r.country.id,
          code: r.country.code,
          nameUk: r.country.nameUk,
          nameEn: r.country.nameEn,
          artist: r.country.artist,
          songTitle: r.country.songTitle,
          juryPoints: r.juryPoints,
          telePoints: r.telePoints,
          totalPoints: r.totalPoints,
        })),
        juryBallotsCount: juryVotes.length,
        teleBallotsCount: teleVotes.length,
        public: true,
      });
      setArchiveTitle('');
      notify('success', 'Архів створено', 'Результати збережено в історію.');
    } catch (err) {
      notify('error', 'Помилка', err instanceof Error ? err.message : 'Не вдалося архівувати.');
    } finally {
      setSaving(false);
    }
  };

  const navItems: Array<{ id: AdminSection; label: string; Icon: typeof Users; badge?: number }> = [
    { id: 'theme', label: 'Дизайн і тема', Icon: Palette },
    { id: 'telegram', label: 'Telegram і сезони', Icon: Radio },
    { id: 'users', label: 'Користувачі і журі', Icon: Users, badge: directoryUsers.length },
    {
      id: 'complaints',
      label: 'Скарги',
      Icon: ShieldAlert,
      badge: newComplaintsCount > 0 ? newComplaintsCount : undefined,
    },
    { id: 'countries', label: 'Країни та журі', Icon: Flag },
    { id: 'settings', label: 'Налаштування', Icon: Settings },
    { id: 'codes', label: 'Коди голосування', Icon: Ticket },
    { id: 'archive', label: 'Архів та база', Icon: Archive },
  ];

  return (
    <div className="space-y-6 pb-16">
      <div className="border-b border-[var(--border)] pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink)]">
            Адміністрування
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Усі налаштування, дизайн, ролі кураторів, скарги та голоси зберігаються у хмарній базі постійно.
          </p>
        </div>
        {!configExists && (
          <button
            type="button"
            onClick={async () => {
              try {
                await initializeCoreDatabase(user.uid);
                notify('success', 'Базу ініціалізовано', 'Початкові налаштування і чати створено.');
              } catch (err) {
                notify(
                  'error',
                  'Помилка ініціалізації',
                  err instanceof Error ? err.message : 'Не вдалося ініціалізувати базу.'
                );
              }
            }}
            className="min-btn-primary rounded-lg px-4 py-2 text-xs font-medium cursor-pointer shrink-0"
          >
            Ініціалізувати базу
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-3 space-y-1">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </span>
                {badge !== undefined && (
                  <span
                    className={`font-tabular text-xs ${
                      active
                        ? 'opacity-85'
                        : id === 'complaints'
                          ? 'text-[var(--danger)] font-semibold'
                          : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 min-w-0 space-y-5">
          {/* THEME & CHRISTMAS MODE */}
          {section === 'theme' && (
            <div className="min-card p-6">
              <ThemeStudio notify={notify} />
            </div>
          )}

          {/* TELEGRAM CHANNEL SYNC & STARVISION 1-9 IMPORT */}
          {section === 'telegram' && <AdminTelegramTab notify={notify} />}

          {/* USERS & CURATORS */}
          {section === 'users' && (
            <div className="space-y-5">
              <div className="min-card p-5 space-y-2">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">
                  Підключені користувачі ({directoryUsers.length})
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Щойно людина входить через Google, вона автоматично з’являється в цьому списку. Натисніть «Призначити», щоб записати її у куратори або журі й закріпити країни.
                </p>
              </div>

              {editingUser && (
                <form
                  ref={userFormRef}
                  onSubmit={handleSaveUser}
                  className="sv-modal-card p-5 space-y-4 border-2 border-[var(--accent)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[var(--ink)]">
                        {editingUser.displayName}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)]">
                        {emailsMap[editingUser.uid] || '—'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingUser(null)}
                      className="text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      Скасувати
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--ink-secondary)]">Роль</label>
                      <select
                        value={userDraft.role}
                        onChange={(e) =>
                          setUserDraft({ ...userDraft, role: e.target.value as AppUserRole })
                        }
                        disabled={editingUser.uid === user.uid}
                        className="min-input w-full px-3 py-2 text-sm disabled:opacity-60"
                      >
                        {editingUser.uid === user.uid ? (
                          <option value="admin">Адміністратор (лише ви)</option>
                        ) : (
                          <>
                            <option value="participant">Учасник</option>
                            <option value="curator">Куратор</option>
                            <option value="jury">Журі</option>
                          </>
                        )}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--ink-secondary)]">
                        Нотатка
                      </label>
                      <input
                        type="text"
                        value={userDraft.notes}
                        onChange={(e) => setUserDraft({ ...userDraft, notes: e.target.value })}
                        placeholder="Коментар для себе..."
                        className="min-input w-full px-3 py-2 text-sm"
                        maxLength={300}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[var(--ink-secondary)]">
                      Закріплені країни ({userDraft.assignedCountryIds.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {countries.length === 0 ? (
                        <span className="text-xs text-[var(--ink-muted)]">
                          Спочатку додайте країни у розділі «Країни та журі».
                        </span>
                      ) : (
                        countries.map((c) => {
                          const picked = userDraft.assignedCountryIds.includes(c.id);
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() =>
                                setUserDraft((prev) => ({
                                  ...prev,
                                  assignedCountryIds: picked
                                    ? prev.assignedCountryIds.filter((id) => id !== c.id)
                                    : [...prev.assignedCountryIds, c.id],
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs cursor-pointer ${
                                picked
                                  ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                                  : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                              }`}
                            >
                              <CountryFlag code={c.code} size="sm" />
                              {c.code}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Admin-assigned forbidden countries for jury voting (2, 3, 4 or any number) */}
                  <div className="space-y-2 pt-3 border-t border-[var(--border)]">
                    <div className="text-xs font-semibold text-[var(--danger)]">
                      Заборонені країни для голосування журі ({userDraft.blockedCountryIds.length})
                    </div>
                    <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                      Оберіть 2, 3, 4 або будь-яку кількість країн, за які це журі НЕ зможе голосувати (додатково до власної країни).
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {countries.length === 0 ? (
                        <span className="text-xs text-[var(--ink-muted)]">
                          Немає активних країн.
                        </span>
                      ) : (
                        countries.map((c) => {
                          const blocked = userDraft.blockedCountryIds.includes(c.id);
                          return (
                            <button
                              key={`blk_${c.id}`}
                              type="button"
                              onClick={() =>
                                setUserDraft((prev) => ({
                                  ...prev,
                                  blockedCountryIds: blocked
                                    ? prev.blockedCountryIds.filter((id) => id !== c.id)
                                    : [...prev.blockedCountryIds, c.id],
                                }))
                              }
                              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                                blocked
                                  ? 'bg-[var(--danger)] text-white border-[var(--danger)]'
                                  : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--danger)]'
                              }`}
                            >
                              <CountryFlag code={c.code} size="sm" />
                              {c.code}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                    <label className="inline-flex items-center gap-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={userDraft.active}
                        onChange={(e) => setUserDraft({ ...userDraft, active: e.target.checked })}
                        className="accent-[var(--accent)]"
                      />
                      Акаунт активний
                    </label>
                    <button
                      type="submit"
                      disabled={saving}
                      className="min-btn-primary inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Зберегти роль
                    </button>
                  </div>
                </form>
              )}

              <div className="min-card overflow-hidden">
                <div className="overflow-x-auto min-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)]">
                        <th className="py-2.5 px-4">Користувач</th>
                        <th className="py-2.5 px-4">Роль</th>
                        <th className="py-2.5 px-4">Країни</th>
                        <th className="py-2.5 px-4 hidden sm:table-cell">Приєднався</th>
                        <th className="py-2.5 px-4 text-right">Дії</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {directoryUsers.map((u) => (
                        <tr key={u.uid} className="hover:bg-[var(--surface-hover)]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              {u.photoURL ? (
                                <img
                                  src={u.photoURL}
                                  alt={u.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full border border-[var(--border)] object-cover shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-semibold flex items-center justify-center shrink-0">
                                  {u.displayName.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-[var(--ink)] truncate">
                                  {u.displayName}
                                </div>
                                <div className="text-[var(--ink-muted)] truncate">
                                  {emailsMap[u.uid] || u.nickname}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-medium">
                            <span
                              className={
                                u.role === 'admin'
                                  ? 'text-[var(--danger)]'
                                  : u.role === 'curator'
                                    ? 'text-[var(--ok)]'
                                    : 'text-[var(--ink-secondary)]'
                              }
                            >
                              {ROLE_LABELS[u.role]}
                            </span>
                            {!u.active && <span className="text-[var(--ink-muted)]"> · вимк.</span>}
                          </td>
                          <td className="py-3 px-4 font-tabular text-[var(--ink-secondary)]">
                            <div>
                              {u.assignedCountryIds.length > 0
                                ? u.assignedCountryIds
                                    .map(
                                      (id) =>
                                        countries.find((c) => c.id === id)?.code || id.toUpperCase()
                                    )
                                    .join(', ')
                                : '—'}
                            </div>
                            {u.blockedCountryIds && u.blockedCountryIds.length > 0 && (
                              <div className="text-[10px] text-[var(--danger)] font-semibold mt-0.5">
                                Блок:{' '}
                                {u.blockedCountryIds
                                  .map(
                                    (id) =>
                                      countries.find((c) => c.id === id)?.code || id.toUpperCase()
                                  )
                                  .join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 hidden sm:table-cell font-tabular text-[var(--ink-muted)]">
                            {formatTimestamp(u.joinedAt)}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                            <button
                              type="button"
                              onClick={() => startEditUser(u)}
                              className="font-medium text-[var(--ink)] hover:underline cursor-pointer"
                            >
                              Призначити
                            </button>
                            {u.uid !== user.uid && (
                              confirmDeleteUserUid === u.uid ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await adminDeleteUser(u.uid);
                                        setConfirmDeleteUserUid(null);
                                        notify(
                                          'success',
                                          'Видалено',
                                          `${u.displayName} видалено зі списку.`
                                        );
                                      } catch (err) {
                                        notify(
                                          'error',
                                          'Помилка',
                                          err instanceof Error ? err.message : 'Не вдалося видалити користувача.'
                                        );
                                      }
                                    }}
                                    className="text-[var(--danger)] font-bold hover:underline cursor-pointer"
                                  >
                                    Точно?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserUid(null)}
                                    className="text-[var(--ink-muted)] hover:underline cursor-pointer"
                                  >
                                    Ні
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserUid(u.uid)}
                                  className="text-[var(--danger)] hover:underline cursor-pointer"
                                >
                                  Видалити
                                </button>
                              )
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* COMPLAINTS INBOX */}
          {section === 'complaints' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">
                  Вхідні скарги ({filteredComplaints.length})
                </h2>
                <div className="flex flex-wrap gap-1 border border-[var(--border)] bg-[var(--surface)] rounded-lg p-0.5 text-xs">
                  {(['all', 'new', 'in_review', 'resolved', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setCmpFilter(st)}
                      className={`px-2.5 py-1 rounded-md cursor-pointer ${
                        cmpFilter === st
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] font-medium'
                          : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {st === 'all' ? 'Усі' : COMPLAINT_STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
                  Скарг у цій категорії немає.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredComplaints.map((c) => {
                    const draft = replyDrafts[c.id] || {
                      status: c.status,
                      reply: c.adminReply || '',
                    };
                    return (
                      <article key={c.id} className="min-card p-5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                          <div className="flex items-center gap-2">
                            <span
                              className={
                                c.status === 'new'
                                  ? 'text-[var(--danger)] font-semibold'
                                  : c.status === 'resolved'
                                    ? 'text-[var(--ok)] font-medium'
                                    : 'text-[var(--ink-secondary)] font-medium'
                              }
                            >
                              {COMPLAINT_STATUS_LABELS[c.status]}
                            </span>
                            <span>·</span>
                            <span className="text-[var(--ink)] font-medium">{c.authorName}</span>
                            {c.countryCode && (
                              <>
                                <span>·</span>
                                <span className="font-tabular">{c.countryCode}</span>
                              </>
                            )}
                          </div>
                          <span className="font-tabular">{formatTimestamp(c.createdAt)}</span>
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-[var(--ink)]">{c.subject}</h3>
                          <p className="text-sm text-[var(--ink-secondary)] whitespace-pre-line">
                            {c.message}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [c.id]: {
                                    ...draft,
                                    status: e.target.value as ComplaintStatus,
                                  },
                                }))
                              }
                              className="min-input px-3 py-1.5 text-xs"
                            >
                              <option value="new">Нова</option>
                              <option value="in_review">На розгляді</option>
                              <option value="resolved">Вирішено</option>
                              <option value="rejected">Відхилено</option>
                            </select>
                            <input
                              type="text"
                              value={draft.reply}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [c.id]: { ...draft, reply: e.target.value },
                                }))
                              }
                              placeholder="Відповідь автору скарги..."
                              className="min-input px-3 py-1.5 text-xs sm:col-span-2"
                              maxLength={1500}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminDeleteComplaint(c.id);
                                  notify('success', 'Видалено', 'Скаргу видалено.');
                                } catch (err) {
                                  notify(
                                    'error',
                                    'Помилка',
                                    err instanceof Error ? err.message : 'Не вдалося видалити скаргу.'
                                  );
                                }
                              }}
                              className="text-xs text-[var(--danger)] hover:underline cursor-pointer inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3 h-3" /> Видалити
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await adminRespondComplaint(c.id, draft.status, draft.reply);
                                  notify(
                                    'success',
                                    'Оновлено',
                                    'Відповідь збережено та видима автору.'
                                  );
                                } catch (err) {
                                  notify(
                                    'error',
                                    'Помилка',
                                    err instanceof Error ? err.message : 'Не вдалося зберегти відповідь.'
                                  );
                                }
                              }}
                              className="min-btn-primary rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                            >
                              Зберегти відповідь
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* COUNTRIES & JURY LOCKS */}
          {section === 'countries' && (
            <div className="space-y-5">
              <form
                ref={countryFormRef}
                onSubmit={handleSaveCountry}
                className={`p-5 space-y-4 ${
                  editingCountryId
                    ? 'sv-modal-card border-2 border-[var(--accent)]'
                    : 'min-card'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[var(--ink)]">
                    {editingCountryId ? 'Редагувати країну' : 'Додати країну'}
                  </h2>
                  <div className="flex items-center gap-3">
                    {editingCountryId && (
                      <button
                        type="button"
                        onClick={resetCountryForm}
                        className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                      >
                        Скасувати
                      </button>
                    )}
                    {countries.length === 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await seedStarterCountries();
                            notify('success', 'Додано', 'Імпортовано 8 стартових країн.');
                          } catch (err) {
                            notify(
                              'error',
                              'Помилка',
                              err instanceof Error ? err.message : 'Не вдалося додати стартові країни.'
                            );
                          }
                        }}
                        className="text-xs font-medium text-[var(--ok)] hover:underline cursor-pointer"
                      >
                        Додати стартові країни
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    placeholder="Код (UA, TR)"
                    value={countryForm.code}
                    onChange={(e) => {
                      const code = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
                      const resolved = code.length >= 2 ? resolveCountryEntry({ code }) : null;
                      setCountryForm((prev) => ({
                        ...prev,
                        code,
                        nameUk: resolved && resolved.code !== 'XX' ? resolved.uk : prev.nameUk,
                        nameEn: resolved && resolved.code !== 'XX' ? resolved.en : prev.nameEn,
                      }));
                    }}
                    className="min-input px-3 py-2 text-sm"
                    maxLength={4}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Назва країни (UK)"
                    value={countryForm.nameUk}
                    onChange={(e) => setCountryForm({ ...countryForm, nameUk: e.target.value })}
                    className="min-input px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Артист"
                    value={countryForm.artist}
                    onChange={(e) => setCountryForm({ ...countryForm, artist: e.target.value })}
                    className="min-input px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Пісня"
                    value={countryForm.songTitle}
                    onChange={(e) => setCountryForm({ ...countryForm, songTitle: e.target.value })}
                    className="min-input px-3 py-2 text-sm"
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Порядок"
                    value={countryForm.runningOrder}
                    onChange={(e) =>
                      setCountryForm({ ...countryForm, runningOrder: Number(e.target.value) || 1 })
                    }
                    className="min-input px-3 py-2 text-sm font-tabular"
                  />
                  <select
                    value={countryForm.curatorUid}
                    onChange={(e) => setCountryForm({ ...countryForm, curatorUid: e.target.value })}
                    className="min-input px-3 py-2 text-sm sm:col-span-2"
                  >
                    <option value="">Куратор не призначений</option>
                    {curatorsList.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName} ({ROLE_LABELS[u.role]})
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-btn-primary inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    {editingCountryId ? 'Оновити' : 'Додати'}
                  </button>
                </div>
              </form>

              <div className="min-card overflow-hidden">
                <div className="overflow-x-auto min-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)]">
                        <th className="py-2.5 px-4">№</th>
                        <th className="py-2.5 px-4">Країна</th>
                        <th className="py-2.5 px-4">Артист · Пісня</th>
                        <th className="py-2.5 px-4">Журі</th>
                        <th className="py-2.5 px-4 text-right">Дії</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border)]">
                      {countries.map((c) => {
                        const ballot = juryVotes.find((v) => v.fromCountryId === c.id);
                        return (
                          <tr key={c.id} className="hover:bg-[var(--surface-hover)]">
                            <td className="py-2.5 px-4 font-tabular text-[var(--ink-muted)]">
                              {c.runningOrder}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-[var(--ink)]">
                              <div className="flex items-center gap-2">
                                <CountryFlag code={c.code} size="sm" />
                                {c.nameUk}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-[var(--ink-secondary)]">
                              {c.artist} · «{c.songTitle}»
                            </td>
                            <td className="py-2.5 px-4">
                              {ballot ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await toggleJuryBallotLock(c.id, !ballot.locked);
                                      notify(
                                        'success',
                                        'Оновлено',
                                        ballot.locked ? 'Бюлетень розблоковано.' : 'Бюлетень заблоковано.'
                                      );
                                    } catch (err) {
                                      notify(
                                        'error',
                                        'Помилка',
                                        err instanceof Error ? err.message : 'Не вдалося змінити статус журі.'
                                      );
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-[var(--ok)] hover:underline cursor-pointer"
                                >
                                  {ballot.locked ? (
                                    <Lock className="w-3 h-3" />
                                  ) : (
                                    <Unlock className="w-3 h-3" />
                                  )}
                                  {ballot.locked ? 'Подано' : 'Розблок.'}
                                </button>
                              ) : (
                                <span className="text-[var(--ink-muted)]">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => editCountry(c)}
                                className="font-medium text-[var(--ink)] hover:underline cursor-pointer"
                              >
                                Ред.
                              </button>
                              {confirmDeleteCountryId === c.id ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await removeCountry(c.id);
                                        setConfirmDeleteCountryId(null);
                                        notify('success', 'Видалено', `Країну «${c.nameUk}» видалено.`);
                                      } catch (err) {
                                        notify(
                                          'error',
                                          'Помилка',
                                          err instanceof Error ? err.message : 'Не вдалося видалити країну.'
                                        );
                                      }
                                    }}
                                    className="text-[var(--danger)] font-bold hover:underline cursor-pointer"
                                  >
                                    Точно?
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCountryId(null)}
                                    className="text-[var(--ink-muted)] hover:underline cursor-pointer"
                                  >
                                    Ні
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteCountryId(c.id)}
                                  className="text-[var(--danger)] hover:underline cursor-pointer"
                                >
                                  Видалити
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PERSISTENT SETTINGS */}
          {section === 'settings' && (
            <div className="space-y-5">
              {/* Quick Design Switcher inside Admin Settings */}
              <div className="min-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-[var(--ink)]">
                      Перемикач дизайну сайту
                    </h2>
                    <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                      Тільки ви бачите цей блок. Обраний дизайн одразу застосовується для всіх користувачів.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSection('theme')}
                    className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Тонкі налаштування кольорів →
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {THEME_PRESETS.map((preset) => {
                    const active = activeTheme.themePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          setSaving(true);
                          try {
                            await saveThemeConfig(config, {
                              festiveMode: false,
                              themeSurfaceMode: preset.themeSurfaceMode,
                              themePreset: preset.id,
                              themeAccent: preset.themeAccent,
                              themeBg: preset.themeBg,
                              themeSurface: preset.themeSurface,
                              themeInk: preset.themeInk,
                              snowEnabled: false,
                              lightsEnabled: false,
                              ornamentsEnabled: false,
                            });
                            notify(
                              'success',
                              'Дизайн перемкнено',
                              `Стиль «${preset.label}» активний для всіх.`
                            );
                          } catch (err) {
                            notify(
                              'error',
                              'Помилка',
                              err instanceof Error ? err.message : 'Не вдалося змінити дизайн.'
                            );
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className={`text-left rounded-xl p-2.5 border cursor-pointer transition-all ${
                          active
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 bg-[var(--accent-soft)]'
                            : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)]/60'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: preset.themeBg }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: preset.themeSurface }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: preset.themeAccent }}
                          />
                        </div>
                        <div className="font-display text-xs font-bold text-[var(--ink)] truncate">
                          {preset.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSaveSettings} className="min-card p-6 space-y-5">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">
                  Налаштування конкурсу (зберігаються постійно)
                </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Коротка назва
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.contestName}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, contestName: e.target.value })
                    }
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">Рік</label>
                  <input
                    type="text"
                    value={settingsDraft.contestYear}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, contestYear: e.target.value })
                    }
                    className="min-input w-full px-3 py-2 text-sm font-tabular"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Головний заголовок
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.mainTitle}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, mainTitle: e.target.value })
                    }
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Гасло / опис
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.slogan}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, slogan: e.target.value })}
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Місто-господар
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.hostCity}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, hostCity: e.target.value })
                    }
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1 col-span-2">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      Країна-господар
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.hostCountry}
                      onChange={(e) => {
                        const val = e.target.value;
                        const resolved = resolveCountryEntry({ code: '', nameUk: val, nameEn: val });
                        setSettingsDraft((prev) => ({
                          ...prev,
                          hostCountry: val,
                          hostCountryCode:
                            resolved.code !== 'XX' ? resolved.code : prev.hostCountryCode,
                        }));
                      }}
                      className="min-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      ISO код
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.hostCountryCode}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          hostCountryCode: e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4),
                        })
                      }
                      maxLength={4}
                      placeholder="TR"
                      className="min-input w-full px-3 py-2 text-sm font-tabular uppercase"
                    />
                  </div>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Шкала балів журі (через кому)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.juryPointsStr}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, juryPointsStr: e.target.value })
                    }
                    className="min-input w-full px-3 py-2 text-sm font-tabular"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Режим телеголосування
                  </label>
                  <select
                    value={settingsDraft.teleMode}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        teleMode: e.target.value as 'fixed' | 'flexible',
                      })
                    }
                    className="min-input w-full px-3 py-2 text-sm"
                  >
                    <option value="fixed">Фіксований набір балів</option>
                    <option value="flexible">Вільний розподіл</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      Сума балів теле
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={settingsDraft.teleTotalPoints}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          teleTotalPoints: Number(e.target.value) || 60,
                        })
                      }
                      className="min-input w-full px-3 py-2 text-sm font-tabular"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      К-ть країн у голосі
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={settingsDraft.teleCountryCount}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          teleCountryCount: Math.max(1, Math.min(20, Number(e.target.value) || 8)),
                        })
                      }
                      className="min-input w-full px-3 py-2 text-sm font-tabular"
                    />
                  </div>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Фіксований розподіл (через кому)
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.teleFixedStr}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, teleFixedStr: e.target.value })
                    }
                    className="min-input w-full px-3 py-2 text-sm font-tabular"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Примітка сезону
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.headerNote}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, headerNote: e.target.value })
                    }
                    maxLength={100}
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--ink-secondary)]">
                    Текст футера
                  </label>
                  <input
                    type="text"
                    value={settingsDraft.footerText}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, footerText: e.target.value })
                    }
                    maxLength={260}
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Event Countdown Timer Block */}
              <div className="pt-4 border-t border-[var(--border)] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[var(--accent)]" />
                    <h3 className="font-display text-sm font-bold text-[var(--ink)]">
                      Таймер події над новинами на головній (в реальному часі)
                    </h3>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--ink)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settingsDraft.countdownEnabled}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, countdownEnabled: e.target.checked })
                      }
                      className="accent-[var(--accent)]"
                    />
                    Показувати над блоком новин
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      Назва події (що наближається)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.countdownTitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, countdownTitle: e.target.value })
                      }
                      placeholder="Напр. Фінал STAR VISION 09"
                      maxLength={120}
                      className="min-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">
                      Дата та час події
                    </label>
                    <input
                      type="datetime-local"
                      value={settingsDraft.countdownTarget}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, countdownTarget: e.target.value })
                      }
                      className="min-input w-full px-3 py-2 text-sm font-tabular"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-medium text-[var(--ink-secondary)]">
                        Текст після завершення відліку
                      </label>
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {[
                          { label: '+24 год', hours: 24 },
                          { label: '+3 дні', hours: 72 },
                          { label: '+7 днів', hours: 168 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              const d = new Date(Date.now() + preset.hours * 3600 * 1000);
                              const pad = (n: number) => String(n).padStart(2, '0');
                              const localIso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
                                d.getDate()
                              )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                              setSettingsDraft((prev) => ({
                                ...prev,
                                countdownEnabled: true,
                                countdownTarget: localIso,
                              }));
                            }}
                            className="px-2 py-0.5 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] text-[var(--ink-secondary)] cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={settingsDraft.countdownFinishedText}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          countdownFinishedText: e.target.value,
                        })
                      }
                      placeholder="Подія вже триває або розпочалась!"
                      maxLength={120}
                      className="min-input w-full px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex flex-wrap gap-5 text-xs text-[var(--ink-secondary)]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.juryOpen}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, juryOpen: e.target.checked })
                    }
                    className="accent-[var(--accent)]"
                  />
                  Голосування журі відкрито
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.teleOpen}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, teleOpen: e.target.checked })
                    }
                    className="accent-[var(--accent)]"
                  />
                  Телеголосування відкрито
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.resultsPublic}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, resultsPublic: e.target.checked })
                    }
                    className="accent-[var(--accent)]"
                  />
                  Публічна таблиця результатів
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsDraft.teleRestrictOwnCountry}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        teleRestrictOwnCountry: e.target.checked,
                      })
                    }
                    className="accent-[var(--accent)]"
                  />
                  Заборонити голос за свою країну
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="min-btn-primary inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-sm font-medium cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'Збереження...' : 'Зберегти налаштування'}
                </button>
              </div>
              </form>
            </div>
          )}

          {/* VOTING CODES */}
          {section === 'codes' && (
            <div className="space-y-5">
              <form
                onSubmit={handleGenerateCodes}
                className="min-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
              >
                <div className="space-y-1">
                  <label className="text-xs text-[var(--ink-muted)]">Кількість</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={codeForm.count}
                    onChange={(e) =>
                      setCodeForm({ ...codeForm, count: Number(e.target.value) || 1 })
                    }
                    className="min-input w-full px-3 py-2 text-sm font-tabular"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[var(--ink-muted)]">Мітка</label>
                  <input
                    type="text"
                    value={codeForm.label}
                    onChange={(e) => setCodeForm({ ...codeForm, label: e.target.value })}
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[var(--ink-muted)]">Країна глядача</label>
                  <select
                    value={codeForm.homeCountryId}
                    onChange={(e) => setCodeForm({ ...codeForm, homeCountryId: e.target.value })}
                    className="min-input w-full px-3 py-2 text-sm"
                  >
                    <option value="">Будь-яка (без блокування)</option>
                    {countries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.nameUk}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-[var(--ink-muted)]">Свій код (опц.)</label>
                  <input
                    type="text"
                    value={codeForm.customCode}
                    onChange={(e) =>
                      setCodeForm({ ...codeForm, customCode: e.target.value.toUpperCase() })
                    }
                    placeholder="SV09-VIP1"
                    className="min-input w-full px-3 py-2 text-sm font-tabular uppercase"
                  />
                </div>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-btn-primary rounded-lg px-4 py-2 text-sm font-medium cursor-pointer"
                >
                  Створити
                </button>
              </form>

              <div className="min-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--ink)]">Коди ({codes.length})</span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        setCodes(await fetchVotingCodesList());
                      } catch (err) {
                        notify(
                          'error',
                          'Помилка',
                          err instanceof Error ? err.message : 'Не вдалося оновити список кодів.'
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Оновити
                  </button>
                </div>
                <div className="overflow-x-auto min-scroll">
                  <table className="w-full text-left border-collapse text-xs">
                    <tbody className="divide-y divide-[var(--border)]">
                      {codes.map((c) => (
                        <tr key={c.code} className="hover:bg-[var(--surface-hover)]">
                          <td className="py-2.5 px-4 font-tabular font-semibold text-[var(--ink)]">
                            {c.code}
                          </td>
                          <td className="py-2.5 px-4 text-[var(--ink-muted)]">
                            {c.label}
                            {c.homeCountryId && (
                              <span className="ml-2 font-tabular text-[var(--ink-secondary)]">
                                ({countries.find((x) => x.id === c.homeCountryId)?.code || c.homeCountryId.toUpperCase()})
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4">
                            {c.used ? (
                              <span className="text-[var(--ink-muted)]">Використаний</span>
                            ) : c.revoked ? (
                              <span className="text-[var(--danger)]">Відкликаний</span>
                            ) : (
                              <span className="text-[var(--ok)]">Активний</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(c.code);
                                setCopiedCode(c.code);
                                setTimeout(() => setCopiedCode(null), 1500);
                              }}
                              className="text-[var(--ink-secondary)] hover:text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
                            >
                              {copiedCode === c.code ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                              Копіювати
                            </button>
                            {!c.used && (
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await toggleVotingCodeRevoked(c.code, !c.revoked);
                                    setCodes(await fetchVotingCodesList());
                                  } catch (err) {
                                    notify(
                                      'error',
                                      'Помилка',
                                      err instanceof Error ? err.message : 'Не вдалося оновити статус коду.'
                                    );
                                  }
                                }}
                                className="text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                              >
                                {c.revoked ? 'Відновити' : 'Відкликати'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await deleteVotingCode(c.code);
                                  setCodes(await fetchVotingCodesList());
                                } catch (err) {
                                  notify(
                                    'error',
                                    'Помилка',
                                    err instanceof Error ? err.message : 'Не вдалося видалити код.'
                                  );
                                }
                              }}
                              className="text-[var(--danger)] hover:underline cursor-pointer"
                            >
                              Видалити
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ARCHIVE & RESET */}
          {section === 'archive' && (
            <div className="space-y-5">
              <div className="min-card p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">
                  Архівувати поточні результати
                </h2>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={archiveTitle}
                    onChange={(e) => setArchiveTitle(e.target.value)}
                    placeholder={`${config.contestName} — ${config.contestYear}`}
                    className="min-input flex-1 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleArchive}
                    className="min-btn-primary rounded-lg px-4 py-2 text-sm font-medium cursor-pointer shrink-0"
                  >
                    Зберегти в архів
                  </button>
                </div>
              </div>

              <div className="min-card p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">
                  Скидання голосів
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await resetVotes('jury');
                        notify('success', 'Скинуто', 'Голоси журі очищено.');
                      } catch (err) {
                        notify(
                          'error',
                          'Помилка',
                          err instanceof Error ? err.message : 'Не вдалося скинути голоси журі.'
                        );
                      }
                    }}
                    className="min-btn-danger rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer"
                  >
                    Очистити журі
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await resetVotes('tele');
                        notify('success', 'Скинуто', 'Голоси глядачів очищено.');
                      } catch (err) {
                        notify(
                          'error',
                          'Помилка',
                          err instanceof Error ? err.message : 'Не вдалося скинути телеголоси.'
                        );
                      }
                    }}
                    className="min-btn-danger rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer"
                  >
                    Очистити телеголоси
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await resetVotes('both');
                        notify('success', 'Скинуто', 'Усі голоси очищено.');
                      } catch (err) {
                        notify(
                          'error',
                          'Помилка',
                          err instanceof Error ? err.message : 'Не вдалося очистити голоси.'
                        );
                      }
                    }}
                    className="min-btn-danger rounded-lg px-3.5 py-2 text-xs font-medium cursor-pointer"
                  >
                    Очистити все
                  </button>
                </div>
              </div>

              {archives.length > 0 && (
                <div className="min-card divide-y divide-[var(--border)]">
                  {archives.map((a) => (
                    <div
                      key={a.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <div className="font-semibold text-[var(--ink)]">{a.title}</div>
                        <div className="text-xs text-[var(--ink-muted)]">
                          Переможець: {a.winnerNameUk} · {a.winnerTotalPoints} балів
                        </div>
                      </div>
                      {confirmDeleteArchiveId === a.id ? (
                        <span className="inline-flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteArchive(a.id);
                                setConfirmDeleteArchiveId(null);
                                notify('success', 'Видалено', `Архів «${a.title}» видалено.`);
                              } catch (err) {
                                notify(
                                  'error',
                                  'Помилка',
                                  err instanceof Error ? err.message : 'Не вдалося видалити архів.'
                                );
                              }
                            }}
                            className="text-[var(--danger)] font-bold hover:underline cursor-pointer"
                          >
                            Точно?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteArchiveId(null)}
                            className="text-[var(--ink-muted)] hover:underline cursor-pointer"
                          >
                            Ні
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteArchiveId(a.id)}
                          className="text-xs text-[var(--danger)] hover:underline cursor-pointer"
                        >
                          Видалити
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
