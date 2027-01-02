import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  Clock,
  Flag,
  HelpCircle,
  Layers,
  Lock,
  Palette,
  Plus,
  Radio,
  Save,
  Search,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  adminDeleteUser,
  adminUpdateUserRole,
  archiveCurrentResults,
  deleteArchive,
  fetchUsersPrivateEmails,
  initializeCoreDatabase,
  isTelegramArchive,
  removeCountry,
  resetVotes,
  saveContestConfig,
  saveCountry,
  saveThemeConfig,
  seedStarterCountries,
  toggleJuryBallotLock,
} from '../../lib/firestoreService';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { THEME_PRESETS } from '../../lib/themes';
import {
  AppUserRole,
  computeFirestoreLeaderboard,
  FirestoreCountry,
  formatTimestamp,
  UserPublicProfile,
} from '../../lib/firestoreTypes';
import { CLASSIC_JURY_POINTS, DEFAULT_JURY_POINTS } from '../../shared/defaults';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { AdminFactsTab } from './AdminFactsTab';
import { AdminStagesTab } from './AdminStagesTab';
import { AdminTelegramTab } from './AdminTelegramTab';
import { AdminQuizzesTab } from './AdminQuizzesTab';
import { ThemeStudio } from './ThemeStudio';

export type AdminSection =
  | 'hub'
  | 'users'
  | 'countries'
  | 'stages'
  | 'facts'
  | 'theme'
  | 'telegram'
  | 'quizzes'
  | 'settings'
  | 'archive';

interface AdminPanelViewProps {
  initialSection?: AdminSection;
  onBack?: () => void;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const ROLE_LABELS: Record<AppUserRole, string> = {
  participant: 'Учасник',
  curator: 'Куратор',
  jury: 'Журі',
  admin: 'Адмін',
};

function ToggleSwitch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-full text-left flex items-center justify-between gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors ${
        checked
          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
          : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--border-strong)]'
      }`}
    >
      <div className="min-w-0">
        <div className="text-xs font-bold text-[var(--ink)]">{label}</div>
        {hint && <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">{hint}</div>}
      </div>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4.5' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}

export function AdminPanelView({
  initialSection = 'hub',
  onBack,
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
    juryStatuses,
    teleVotes,
    directoryUsers,
    archives,
    quizzes,
    contestFacts,
    stages,
    activeTheme,
    clearTelegramArchives,
  } = useFirebase();

  const [section, setSection] = useState<AdminSection>(initialSection);
  const [settingsSubTab, setSettingsSubTab] = useState<'broadcast' | 'scoring' | 'identity'>('broadcast');
  const [saving, setSaving] = useState(false);
  const countryFormRef = useRef<HTMLFormElement | null>(null);
  const userFormRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const [emailsMap, setEmailsMap] = useState<Record<string, string>>({});
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | AppUserRole>('all');
  const [countrySearch, setCountrySearch] = useState('');

  const [editingUser, setEditingUser] = useState<UserPublicProfile | null>(null);
  const [userDraft, setUserDraft] = useState<{
    role: AppUserRole;
    assignedCountryIds: string[];
    blockedCountryIds: string[];
    active: boolean;
    notes: string;
  }>({ role: 'participant', assignedCountryIds: [], blockedCountryIds: [], active: true, notes: '' });

  const [editingCountryId, setEditingCountryId] = useState<string | null>(null);
  const [countryForm, setCountryForm] = useState({
    code: '',
    nameUk: '',
    nameEn: '',
    artist: '',
    nickname: '',
    songTitle: '',
    songUrl: '',
    duration: '03:00',
    runningOrder: 1,
    performanceInfoUk: '',
    curatorUid: '',
  });

  const [confirmDeleteUserUid, setConfirmDeleteUserUid] = useState<string | null>(null);
  const [confirmDeleteCountryId, setConfirmDeleteCountryId] = useState<string | null>(null);
  const [confirmDeleteArchiveId, setConfirmDeleteArchiveId] = useState<string | null>(null);
  const [confirmClearTgArchives, setConfirmClearTgArchives] = useState(false);
  const [clearingTgArchives, setClearingTgArchives] = useState(false);
  const [confirmResetScope, setConfirmResetScope] = useState<'jury' | 'tele' | 'both' | null>(null);
  const [newJuryPointInput, setNewJuryPointInput] = useState('');

  const telegramArchivesCount = useMemo(
    () => archives.filter((a) => isTelegramArchive(a)).length,
    [archives]
  );
  const manualArchivesCount = archives.length - telegramArchivesCount;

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
    blockTeleTopForJuryTop: config.blockTeleTopForJuryTop !== false,
    teleBlockedCount: typeof config.teleBlockedCount === 'number' ? config.teleBlockedCount : 3,
    resultsPublic: config.resultsPublic,
    predictionsOpen: config.predictionsOpen !== false,
    predictionsDeadline: config.predictionsDeadline || '',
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
      blockTeleTopForJuryTop: config.blockTeleTopForJuryTop !== false,
      teleBlockedCount: typeof config.teleBlockedCount === 'number' ? config.teleBlockedCount : 3,
      resultsPublic: config.resultsPublic,
      predictionsOpen: config.predictionsOpen !== false,
      predictionsDeadline: config.predictionsDeadline || '',
      countdownEnabled: Boolean(config.countdownEnabled),
      countdownTitle: config.countdownTitle || 'Фінал конкурсу',
      countdownTarget: config.countdownTarget || '',
      countdownFinishedText: config.countdownFinishedText || 'Подія вже триває або розпочалась!',
    });
  }, [config]);

  const [archiveTitle, setArchiveTitle] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    if (section === 'users') {
      fetchUsersPrivateEmails().then(setEmailsMap).catch(() => undefined);
    }
  }, [isAdmin, section]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return directoryUsers.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      const email = emailsMap[u.uid] || '';
      return (
        u.displayName.toLowerCase().includes(q) ||
        (u.nickname || '').toLowerCase().includes(q) ||
        email.toLowerCase().includes(q)
      );
    });
  }, [directoryUsers, userSearch, userRoleFilter, emailsMap]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameUk.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q) ||
        c.songTitle.toLowerCase().includes(q)
    );
  }, [countries, countrySearch]);

  const curatorsList = useMemo(
    () => directoryUsers.filter((u) => u.role === 'curator' || u.role === 'admin'),
    [directoryUsers]
  );

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-12 text-center">
        <div className="min-card p-8 space-y-4 relative">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer absolute left-4 top-4"
              aria-label="На головну"
              title="На головну"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
            </button>
          )}
          <Lock className="w-8 h-8 text-[var(--accent)] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">
            Панель адміністратора
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            Увійдіть через Google-акаунт адміністратора, щоб керувати кураторами, дизайном, новинами та налаштуваннями конкурсу.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="min-btn-primary px-5 py-2.5 text-sm cursor-pointer"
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
        <div className="min-card p-8 space-y-3 relative">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center cursor-pointer absolute left-4 top-4"
              aria-label="На головну"
              title="На головну"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
            </button>
          )}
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

  const parseJuryPointsInput = (raw: string): number[] =>
    Array.from(
      new Set(
        raw
          .split(/[\s,;]+/)
          .map((s) => Math.floor(Number(s.trim())))
          .filter((n) => Number.isFinite(n) && n > 0 && n <= 1000)
      )
    )
      .sort((a, b) => b - a)
      .slice(0, 100);

  const juryDraftList = useMemo(
    () => parseJuryPointsInput(settingsDraft.juryPointsStr),
    [settingsDraft.juryPointsStr]
  );
  const juryDraftSum = useMemo(
    () => juryDraftList.reduce((acc, n) => acc + n, 0),
    [juryDraftList]
  );

  const handleAddJuryPoint = () => {
    const val = Math.floor(Number(newJuryPointInput.trim()));
    if (!Number.isFinite(val) || val <= 0 || val > 1000) {
      notify('validation', 'Невірний бал', 'Введіть ціле число від 1 до 1000.');
      return;
    }
    if (juryDraftList.includes(val)) {
      notify('info', 'Вже є у шкалі', `Бал ${val} уже додано до шкали журі.`);
      return;
    }
    if (juryDraftList.length >= 100) {
      notify('validation', 'Досягнуто ліміт', 'Можна задати до 100 унікальних оцінок у шкалі.');
      return;
    }
    const next = [...juryDraftList, val].sort((a, b) => b - a);
    setSettingsDraft((prev) => ({ ...prev, juryPointsStr: next.join(', ') }));
    setNewJuryPointInput('');
  };

  const handleRemoveJuryPoint = (val: number) => {
    const next = juryDraftList.filter((n) => n !== val);
    setSettingsDraft((prev) => ({ ...prev, juryPointsStr: next.join(', ') }));
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!configExists) {
      notify(
        'error',
        'Налаштування ще не завантажилися',
        'Зачекайте завантаження поточних даних з бази або оновіть сторінку, щоб не перезаписати їх стандартними.'
      );
      return;
    }
    const parsedJury = parseJuryPointsInput(settingsDraft.juryPointsStr);
    const parsedTele = settingsDraft.teleFixedStr
      .split(/[\s,;]+/)
      .map((s) => Math.floor(Number(s.trim())))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (parsedJury.length === 0) {
      notify('validation', 'Невірна шкала журі', 'Додайте хоча б один додатний бал (1–1000).');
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
        blockTeleTopForJuryTop: settingsDraft.blockTeleTopForJuryTop,
        teleRequireCode: false,
        teleBlockedCount: settingsDraft.teleBlockedCount,
        resultsPublic: settingsDraft.resultsPublic,
        predictionsOpen: settingsDraft.predictionsOpen,
        predictionsDeadline: settingsDraft.predictionsDeadline,
        countdownEnabled: settingsDraft.countdownEnabled,
        countdownTitle: settingsDraft.countdownTitle,
        countdownTarget: settingsDraft.countdownTarget,
        countdownFinishedText: settingsDraft.countdownFinishedText,
        activeStageId: config.activeStageId || '',
        seeded: true,
        themeSurfaceMode: config.themeSurfaceMode,
        themePreset: config.themePreset,
        themeAccent: config.themeAccent,
        themeBg: config.themeBg,
        themeSurface: config.themeSurface,
        themeInk: config.themeInk,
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
      notify(
        'validation',
        'Перевірте ISO-код',
        'Код країни має містити 2–4 латинські літери (напр. UA, GB, SE).'
      );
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
        songUrl: countryForm.songUrl,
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
        songUrl: '',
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
      songUrl: '',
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
      songUrl: c.songUrl || '',
      duration: c.duration,
      runningOrder: c.runningOrder,
      performanceInfoUk: c.performanceInfoUk,
      curatorUid: c.curatorUid || '',
    });
    window.requestAnimationFrame(() => {
      countryFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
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

  const sectionCards: Array<{
    id: Exclude<AdminSection, 'hub'>;
    title: string;
    description: string;
    Icon: typeof Users;
    badge?: number;
    gold?: boolean;
  }> = [
    {
      id: 'settings',
      title: 'Налаштування',
      description: 'Статуси ефіру, дедлайни, шкала балів, телеголосування й таймер події.',
      Icon: Settings,
    },
    {
      id: 'stages',
      title: 'Етапи',
      description: 'Півфінали, другий шанс, золотий тур, фінал і видимість результатів.',
      Icon: Layers,
      badge: stages.length,
    },
    {
      id: 'countries',
      title: 'Країни та журі',
      description: 'Заявки учасників, пісні, куратори, порядок виступів і блокування бюлетенів.',
      Icon: Flag,
      badge: countries.length,
    },
    {
      id: 'users',
      title: 'Профілі й ролі',
      description: 'Ролі користувачів, прив’язані й заблоковані країни та очищення застарілих ID.',
      Icon: Users,
      badge: directoryUsers.length,
    },
    {
      id: 'telegram',
      title: 'Новини і TG',
      description: 'Синхронізація Telegram-каналу, пости, автооформлення й імпорт сезонів.',
      Icon: Radio,
    },
    {
      id: 'facts',
      title: 'Факти конкурсу',
      description: 'Цікаві факти, які показуються на головній сторінці поруч із показниками.',
      Icon: Sparkles,
      badge: contestFacts.length,
      gold: true,
    },
    {
      id: 'quizzes',
      title: 'Вікторини',
      description: 'Створення, редагування, порядок питань і публікація інтерактивних квізів.',
      Icon: HelpCircle,
      badge: quizzes.length,
    },
    {
      id: 'theme',
      title: 'Дизайн і фон',
      description: 'Теми оформлення, акценти, фонове фото, розмиття та налаштування скла.',
      Icon: Palette,
    },
    {
      id: 'archive',
      title: 'Архів і скидання',
      description: 'Збереження результатів в історію, керування архівами та скидання голосів.',
      Icon: Archive,
      badge: archives.length,
    },
  ];

  const activeSectionCard =
    section === 'hub' ? null : sectionCards.find((c) => c.id === section) || null;

  const openSection = (next: AdminSection) => {
    setSection(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6 pb-16">
      {section === 'hub' ? (
        <>
          {/* Unified Studio Header + Integrated 4-KPI Strip */}
          <header className="min-card overflow-hidden">
            <div className="px-5 py-5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {onBack && (
                  <button
                    type="button"
                    onClick={onBack}
                    className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer mt-0.5"
                    aria-label="На головну"
                    title="На головну"
                  >
                    <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
                  </button>
                )}
                <div className="space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    STAR VISION · Адміністрування
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] tracking-tight">
                    Студія адміністратора
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--ink-muted)] max-w-2xl">
                    Обирайте розділ у вигляді карток: керування ефіром, етапами, учасниками, новинами й дизайном сайту.
                  </p>
                </div>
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
                  className="min-btn-primary px-4 py-2.5 text-xs font-bold cursor-pointer shrink-0"
                >
                  Ініціалізувати базу
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-[var(--border)] divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)] bg-[var(--surface-muted)]/40">
              <button
                type="button"
                onClick={() => openSection('countries')}
                className="px-5 py-3.5 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Країни-учасниці</div>
                <div className="mt-0.5 font-tabular text-xl font-black text-[var(--ink)]">
                  {countries.length}
                </div>
              </button>

              <button
                type="button"
                onClick={() => openSection('users')}
                className="px-5 py-3.5 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer border-l border-[var(--border)] sm:border-l-0"
              >
                <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Користувачі</div>
                <div className="mt-0.5 font-tabular text-xl font-black text-[var(--ink)]">
                  {directoryUsers.length}
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSettingsSubTab('broadcast');
                  openSection('settings');
                }}
                className="px-5 py-3.5 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Бюлетені журі</div>
                <div className="mt-0.5 font-tabular text-xl font-black text-[var(--ink)] flex items-baseline gap-2">
                  <span>{juryVotes.length}</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      config.juryOpen ? 'text-[var(--ok)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {config.juryOpen ? 'відкрито' : 'закрито'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSettingsSubTab('broadcast');
                  openSection('settings');
                }}
                className="px-5 py-3.5 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer border-l border-[var(--border)] sm:border-l-0"
              >
                <div className="text-[11px] font-semibold text-[var(--ink-muted)]">Телеголоси</div>
                <div className="mt-0.5 font-tabular text-xl font-black text-[var(--ink)] flex items-baseline gap-2">
                  <span>{teleVotes.length}</span>
                  <span
                    className={`text-[11px] font-semibold ${
                      config.teleOpen ? 'text-[var(--ok)]' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {config.teleOpen ? 'відкрито' : 'закрито'}
                  </span>
                </div>
              </button>
            </div>
          </header>

          {/* Liquid Glass 3x3 Card Hub (matches Overview bottom cards) */}
          <ScrollReveal>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {sectionCards.map(({ id, title, description, Icon, badge, gold }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => openSection(id)}
                  className="min-card sv-glass-hover p-5 text-left space-y-2 cursor-pointer group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-5 h-5 ${gold ? 'text-[var(--gold)]' : 'text-[var(--accent)]'}`} />
                      {badge !== undefined && (
                        <span className="font-tabular text-xs font-extrabold text-[var(--ink-muted)]">
                          {badge}
                        </span>
                      )}
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] group-hover:translate-x-1 transition-all" />
                  </div>
                  <div className="font-display text-base font-extrabold text-[var(--ink)]">
                    {title}
                  </div>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    {description}
                  </p>
                </button>
              ))}
            </section>
          </ScrollReveal>
        </>
      ) : (
        <div className="-mt-2 border-b border-[var(--border)] pb-3.5 space-y-2">
          <button
            type="button"
            onClick={() => openSection('hub')}
            className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Усі розділи адмін-панелі"
            title="Усі розділи адмін-панелі"
          >
            <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
              {activeSectionCard && (
                <activeSectionCard.Icon
                  className={`w-7 h-7 ${activeSectionCard.gold ? 'text-[var(--gold)]' : 'text-[var(--accent)]'}`}
                />
              )}
              <span>{activeSectionCard ? activeSectionCard.title : 'Студія адміністратора'}</span>
            </h1>
            {activeSectionCard && (
              <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
                {activeSectionCard.description}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Full-Width Active Admin Section */}
      {section !== 'hub' && (
      <div>
        <div className="space-y-5 min-w-0">
          {/* THEME & BACKDROP */}
          {section === 'theme' && (
            <div className="min-card p-5 sm:p-6">
              <ThemeStudio notify={notify} />
            </div>
          )}

          {/* FLEXIBLE CONTEST STAGES */}
          {section === 'stages' && <AdminStagesTab notify={notify} />}

          {/* LIVE FEED & SEASONS IMPORT */}
          {section === 'telegram' && <AdminTelegramTab notify={notify} />}

          {/* CUSTOM CONTEST FACTS */}
          {section === 'facts' && <AdminFactsTab notify={notify} />}

          {/* QUIZ EDITOR */}
          {section === 'quizzes' && <AdminQuizzesTab />}

          {/* USERS & JURY */}
          {section === 'users' && (
          <div className="space-y-5">
            <div className="min-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 border border-[var(--border)] bg-[var(--surface)] rounded-xl p-1 text-xs">
                {(
                  [
                    { id: 'all', label: `Усі (${directoryUsers.length})` },
                    { id: 'admin', label: 'Адмін' },
                    { id: 'curator', label: 'Куратори' },
                    { id: 'jury', label: 'Журі' },
                    { id: 'participant', label: 'Учасники' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setUserRoleFilter(item.id)}
                    className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      userRoleFilter === item.id
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Пошук за ім’ям чи email..."
                  className="min-input w-full pl-8 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            {editingUser && (
              <form
                ref={userFormRef}
                onSubmit={handleSaveUser}
                className="sv-modal-card p-5 sm:p-6 space-y-4 border-2 border-[var(--accent)]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                  <div>
                    <div className="text-sm font-bold text-[var(--ink)]">
                      Редагування: {editingUser.displayName}
                    </div>
                    <div className="text-xs text-[var(--ink-muted)]">
                      {emailsMap[editingUser.uid] || '—'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Закрити
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                    <label className="text-xs font-medium text-[var(--ink-secondary)]">Нотатка</label>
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

                <div className="space-y-2.5">
                  {(() => {
                    const currentIds = new Set(countries.map((c) => c.id));
                    const orphanedAssigned = userDraft.assignedCountryIds.filter(
                      (id) => !currentIds.has(id)
                    );
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-medium text-[var(--ink-secondary)]">
                            Закріплені країни ({userDraft.assignedCountryIds.length})
                          </div>
                          {userDraft.assignedCountryIds.length > 0 && (
                            <div className="flex items-center gap-2">
                              {orphanedAssigned.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUserDraft((prev) => ({
                                      ...prev,
                                      assignedCountryIds: prev.assignedCountryIds.filter((id) =>
                                        currentIds.has(id)
                                      ),
                                    }))
                                  }
                                  className="text-[11px] font-semibold text-[var(--warn)] hover:underline cursor-pointer"
                                >
                                  Прибрати застарілі ({orphanedAssigned.length})
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setUserDraft((prev) => ({
                                    ...prev,
                                    assignedCountryIds: [],
                                  }))
                                }
                                className="text-[11px] font-semibold text-[var(--danger)] hover:underline cursor-pointer"
                              >
                                Очистити всі
                              </button>
                            </div>
                          )}
                        </div>

                        {userDraft.assignedCountryIds.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-2.5">
                            {userDraft.assignedCountryIds.map((cid) => {
                              const found = countries.find((c) => c.id === cid);
                              return (
                                <span
                                  key={`sel_assigned_${cid}`}
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold ${
                                    found
                                      ? 'bg-[var(--surface)] text-[var(--ink)] border-[var(--border-strong)]'
                                      : 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                                  }`}
                                >
                                  <CountryFlag code={found?.code || cid.toUpperCase()} size="sm" />
                                  <span>{found ? `${found.nameUk} (${found.code})` : cid.toUpperCase()}</span>
                                  {!found && (
                                    <span className="text-[10px] opacity-85">· стара</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setUserDraft((prev) => ({
                                        ...prev,
                                        assignedCountryIds: prev.assignedCountryIds.filter(
                                          (id) => id !== cid
                                        ),
                                      }))
                                    }
                                    className="ml-0.5 p-0.5 rounded hover:bg-black/10 cursor-pointer"
                                    title="Видалити цю країну з профілю"
                                    aria-label={`Видалити ${found?.nameUk || cid}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}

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
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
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
                      </>
                    );
                  })()}
                </div>

                <div className="space-y-2.5 pt-3 border-t border-[var(--border)]">
                  {(() => {
                    const currentIds = new Set(countries.map((c) => c.id));
                    const orphanedBlocked = userDraft.blockedCountryIds.filter(
                      (id) => !currentIds.has(id)
                    );
                    return (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-semibold text-[var(--danger)]">
                            Заборонені країни для голосування журі ({userDraft.blockedCountryIds.length})
                          </div>
                          {userDraft.blockedCountryIds.length > 0 && (
                            <div className="flex items-center gap-2">
                              {orphanedBlocked.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUserDraft((prev) => ({
                                      ...prev,
                                      blockedCountryIds: prev.blockedCountryIds.filter((id) =>
                                        currentIds.has(id)
                                      ),
                                    }))
                                  }
                                  className="text-[11px] font-semibold text-[var(--warn)] hover:underline cursor-pointer"
                                >
                                  Прибрати застарілі ({orphanedBlocked.length})
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setUserDraft((prev) => ({
                                    ...prev,
                                    blockedCountryIds: [],
                                  }))
                                }
                                className="text-[11px] font-semibold text-[var(--danger)] hover:underline cursor-pointer"
                              >
                                Очистити всі
                              </button>
                            </div>
                          )}
                        </div>
                        <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                          Оберіть країни, за які це журі НЕ зможе голосувати (додатково до власної країни).
                        </p>
                        {userDraft.blockedCountryIds.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-2.5">
                            {userDraft.blockedCountryIds.map((cid) => {
                              const found = countries.find((c) => c.id === cid);
                              return (
                                <span
                                  key={`sel_blk_${cid}`}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--danger-border)] bg-[var(--surface)] text-[var(--danger)] px-2 py-1 text-xs font-semibold"
                                >
                                  <CountryFlag code={found?.code || cid.toUpperCase()} size="sm" />
                                  <span>{found ? `${found.nameUk} (${found.code})` : cid.toUpperCase()}</span>
                                  {!found && (
                                    <span className="text-[10px] opacity-85">· стара</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setUserDraft((prev) => ({
                                        ...prev,
                                        blockedCountryIds: prev.blockedCountryIds.filter(
                                          (id) => id !== cid
                                        ),
                                      }))
                                    }
                                    className="ml-0.5 p-0.5 rounded hover:bg-black/10 cursor-pointer"
                                    title="Прибрати зі списку заборонених"
                                    aria-label={`Прибрати ${found?.nameUk || cid}`}
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                          {countries.map((c) => {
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
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                                  blocked
                                    ? 'bg-[var(--danger)] text-white border-[var(--danger)]'
                                    : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--danger)]'
                                }`}
                              >
                                <CountryFlag code={c.code} size="sm" />
                                {c.code}
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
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
                    className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Зберегти зміни
                  </button>
                </div>
              </form>
            )}

            <div className="min-card overflow-hidden">
              <div className="overflow-x-auto min-scroll">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)]">
                      <th className="py-3 px-4">Користувач</th>
                      <th className="py-3 px-4">Роль</th>
                      <th className="py-3 px-4">Країни</th>
                      <th className="py-3 px-4 hidden sm:table-cell">Приєднався</th>
                      <th className="py-3 px-4 text-right">Дії</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {filteredUsers.map((u) => (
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
                            className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            Налаштувати
                          </button>
                          {u.uid !== user.uid &&
                            (confirmDeleteUserUid === u.uid ? (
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
                                        err instanceof Error
                                          ? err.message
                                          : 'Не вдалося видалити користувача.'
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
                            ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* COUNTRIES & JURY LOCKS */}
        {section === 'countries' && (
          <div className="space-y-5">
            <form
              ref={countryFormRef}
              onSubmit={handleSaveCountry}
              className={`p-5 space-y-4 ${
                editingCountryId ? 'sv-modal-card border-2 border-[var(--accent)]' : 'min-card'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">
                  {editingCountryId ? 'Редагувати заявку країни' : 'Додати країну-учасницю'}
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
                  className="min-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {editingCountryId ? 'Оновити' : 'Додати'}
                </button>
                <input
                  type="url"
                  placeholder="Посилання на пісню (https://youtube.com/...)"
                  value={countryForm.songUrl}
                  onChange={(e) => setCountryForm({ ...countryForm, songUrl: e.target.value })}
                  className="min-input px-3 py-2 text-sm sm:col-span-2 lg:col-span-3"
                />
                <input
                  type="text"
                  placeholder="Тривалість (03:00)"
                  value={countryForm.duration}
                  onChange={(e) => setCountryForm({ ...countryForm, duration: e.target.value })}
                  className="min-input px-3 py-2 text-sm font-tabular"
                  maxLength={12}
                />
              </div>
            </form>

            <div className="min-card overflow-hidden">
              <div className="px-4 py-3 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--ink)]">
                  Список країн ({filteredCountries.length})
                </span>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={countrySearch}
                    onChange={(e) => setCountrySearch(e.target.value)}
                    placeholder="Пошук країни чи артиста..."
                    className="min-input w-full pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </div>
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
                    {filteredCountries.map((c) => {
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
                                      ballot.locked
                                        ? 'Бюлетень розблоковано.'
                                        : 'Бюлетень заблоковано.'
                                    );
                                  } catch (err) {
                                    notify(
                                      'error',
                                      'Помилка',
                                      err instanceof Error
                                        ? err.message
                                        : 'Не вдалося змінити статус журі.'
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
                            ) : juryStatuses[c.id]?.submitted ? (
                              <span className="text-[var(--ok)] font-semibold">Отримано</span>
                            ) : (
                              <span className="text-[var(--ink-muted)]">Не отримано</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => editCountry(c)}
                              className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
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
                                      notify(
                                        'success',
                                        'Видалено',
                                        `Країну «${c.nameUk}» видалено.`
                                      );
                                    } catch (err) {
                                      notify(
                                        'error',
                                        'Помилка',
                                        err instanceof Error
                                          ? err.message
                                          : 'Не вдалося видалити країну.'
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

        {/* PERSISTENT SETTINGS — ORGANIZED INTO 3 CLEAN SUB-TABS */}
        {section === 'settings' && (
          <form onSubmit={handleSaveSettings} className="space-y-5">
            <div className="min-card p-1.5 flex flex-wrap gap-1">
              {(
                [
                  { id: 'broadcast', label: 'Ефір і статуси', Icon: SlidersHorizontal },
                  { id: 'scoring', label: 'Шкала балів і обмеження', Icon: Settings },
                  { id: 'identity', label: 'Назва, футер і таймер', Icon: Clock },
                ] as const
              ).map((tabItem) => {
                const TabIcon = tabItem.Icon;
                const active = settingsSubTab === tabItem.id;
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setSettingsSubTab(tabItem.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer transition-all ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-ink)] shadow-sm'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tabItem.label}</span>
                  </button>
                );
              })}
            </div>

            {settingsSubTab === 'broadcast' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-6 min-card p-5 space-y-3">
                  <div className="flex items-center gap-2 font-display text-sm font-bold text-[var(--ink)]">
                    <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
                    <span>Швидкі перемикачі ефіру</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <ToggleSwitch
                      checked={settingsDraft.juryOpen}
                      onChange={(v) => setSettingsDraft({ ...settingsDraft, juryOpen: v })}
                      label="Голосування журі"
                      hint="Дозвіл подавати бали"
                    />
                    <ToggleSwitch
                      checked={settingsDraft.teleOpen}
                      onChange={(v) => setSettingsDraft({ ...settingsDraft, teleOpen: v })}
                      label="Телеголосування"
                      hint="Голосування глядачів"
                    />
                    <ToggleSwitch
                      checked={settingsDraft.resultsPublic}
                      onChange={(v) => setSettingsDraft({ ...settingsDraft, resultsPublic: v })}
                      label="Публічні результати"
                      hint="Відкрити таблицю й матрицю"
                    />
                    <ToggleSwitch
                      checked={settingsDraft.teleRestrictOwnCountry}
                      onChange={(v) =>
                        setSettingsDraft({ ...settingsDraft, teleRestrictOwnCountry: v })
                      }
                      label="Без голосу за себе"
                      hint="Блок власної країни теле"
                    />
                    <ToggleSwitch
                      checked={settingsDraft.blockTeleTopForJuryTop}
                      onChange={(v) =>
                        setSettingsDraft({ ...settingsDraft, blockTeleTopForJuryTop: v })
                      }
                      label="Без топ-балу фавориту журі"
                      hint="Заборона макс. оцінки в теле"
                    />
                    <ToggleSwitch
                      checked={settingsDraft.predictionsOpen}
                      onChange={(v) =>
                        setSettingsDraft({ ...settingsDraft, predictionsOpen: v })
                      }
                      label="Турнір прогнозів"
                      hint="Прийом ставок до дедлайну"
                    />
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 flex flex-col justify-center gap-1">
                      <label className="text-[11px] font-bold text-[var(--ink)]">
                        Дедлайн прогнозів
                      </label>
                      <input
                        type="datetime-local"
                        value={settingsDraft.predictionsDeadline}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            predictionsDeadline: e.target.value,
                          })
                        }
                        className="min-input w-full px-2 py-1 text-xs font-tabular"
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6 min-card p-5 space-y-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-sm font-bold text-[var(--ink)]">
                      Швидка зміна дизайну
                    </div>
                    <button
                      type="button"
                      onClick={() => setSection('theme')}
                      className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Детальний редактор і фон →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                          className={`text-left rounded-xl p-2 border cursor-pointer transition-all ${
                            active
                              ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/30 bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)]/60'
                          }`}
                        >
                          <div className="flex items-center gap-1 mb-1">
                            <span
                              className="w-3 h-3 rounded-full border border-black/20"
                              style={{ backgroundColor: preset.themeBg }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/20"
                              style={{ backgroundColor: preset.themeSurface }}
                            />
                            <span
                              className="w-3 h-3 rounded-full border border-black/20"
                              style={{ backgroundColor: preset.themeAccent }}
                            />
                          </div>
                          <div className="text-[11px] font-bold text-[var(--ink)] truncate">
                            {preset.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {settingsSubTab === 'identity' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Brand & Identity */}
                <div className="lg:col-span-6 min-card p-5 space-y-4">
                  <h2 className="font-display text-sm font-bold text-[var(--ink)] border-b border-[var(--border)] pb-2.5">
                    Брендинг і місто-господар
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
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
                      Головний заголовок на сайті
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
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, slogan: e.target.value })
                      }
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
                      <label className="text-xs font-medium text-[var(--ink-secondary)]">ISO</label>
                      <input
                        type="text"
                        value={settingsDraft.hostCountryCode}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            hostCountryCode: e.target.value
                              .toUpperCase()
                              .replace(/[^A-Z]/g, '')
                              .slice(0, 4),
                          })
                        }
                        maxLength={4}
                        placeholder="TR"
                        className="min-input w-full px-3 py-2 text-sm font-tabular uppercase"
                      />
                    </div>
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
                </div>

                {/* Event Countdown Card inside Identity sub-tab */}
                <div className="lg:col-span-6 min-card p-5 space-y-3.5 self-start">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[var(--accent)]" />
                      <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                        Таймер події над головним блоком
                      </h2>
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
                      Увімкнено
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--ink-secondary)]">
                        Назва події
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
                        Дата та час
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
                          Текст після завершення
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
              </div>
            )}

            {settingsSubTab === 'scoring' && (
              <div className="min-card p-5 space-y-4">
                <h2 className="font-display text-sm font-bold text-[var(--ink)] border-b border-[var(--border)] pb-2.5">
                  Шкала балів журі та телеголосування
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="space-y-3 sm:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-medium text-[var(--ink-secondary)]">
                          Шкала балів журі (будь-яка кількість до 100 значень)
                        </label>
                        <span className="text-[11px] font-tabular font-semibold text-[var(--accent)]">
                          Оцінок: {juryDraftList.length} · Сума: {juryDraftSum} б.
                        </span>
                      </div>

                      {/* Interactive score chips */}
                      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 space-y-2.5">
                        {juryDraftList.length === 0 ? (
                          <div className="text-xs text-[var(--ink-muted)]">
                            Шкала порожня — додайте бали нижче або вставте список через кому.
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {juryDraftList.map((pts) => (
                              <span
                                key={pts}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] text-xs font-tabular font-bold text-[var(--ink)]"
                              >
                                <span>{pts}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveJuryPoint(pts)}
                                  className="text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                                  title={`Прибрати ${pts}`}
                                  aria-label={`Прибрати бал ${pts}`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--border)]">
                          <input
                            type="number"
                            min={1}
                            max={1000}
                            value={newJuryPointInput}
                            onChange={(e) => setNewJuryPointInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddJuryPoint();
                              }
                            }}
                            placeholder="Новий бал (напр. 30)"
                            className="min-input w-44 px-3 py-1.5 text-xs font-tabular"
                          />
                          <button
                            type="button"
                            onClick={handleAddJuryPoint}
                            className="min-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Додати</span>
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 ml-auto text-[11px]">
                            <button
                              type="button"
                              onClick={() =>
                                setSettingsDraft((prev) => ({
                                  ...prev,
                                  juryPointsStr: [...DEFAULT_JURY_POINTS].sort((a, b) => b - a).join(', '),
                                }))
                              }
                              className="text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              StarVision (10)
                            </button>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <button
                              type="button"
                              onClick={() =>
                                setSettingsDraft((prev) => ({
                                  ...prev,
                                  juryPointsStr: [...CLASSIC_JURY_POINTS].sort((a, b) => b - a).join(', '),
                                }))
                              }
                              className="text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              Класична (12–1)
                            </button>
                            <span className="text-[var(--ink-muted)]">·</span>
                            <button
                              type="button"
                              onClick={() =>
                                setSettingsDraft((prev) => ({
                                  ...prev,
                                  juryPointsStr: '',
                                }))
                              }
                              className="text-[var(--danger)] hover:underline cursor-pointer"
                            >
                              Очистити
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] text-[var(--ink-muted)]">
                          Або редагуйте списком (через кому або пробіл):
                        </label>
                        <input
                          type="text"
                          value={settingsDraft.juryPointsStr}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, juryPointsStr: e.target.value })
                          }
                          placeholder="25, 20, 17, 14, 12, 9, 7, 5, 3, 1"
                          className="min-input w-full px-3 py-2 text-sm font-tabular"
                        />
                        <p className="text-[11px] text-[var(--ink-muted)] leading-relaxed">
                          Кожен бал має бути унікальним цілим числом (1–1000). Якщо доступних для голосування країн менше, ніж оцінок у шкалі (наприклад, 10 країн мінус власна = 9), у бюлетені тимчасово показуються перші {Math.max(0, countries.length - 1)} найвищих балів, але вся ваша шкала зберігається повністю.
                        </p>
                      </div>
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
                          Сума балів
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
                          К-ть країн
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={settingsDraft.teleCountryCount}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...settingsDraft,
                              teleCountryCount: Math.max(
                                1,
                                Math.min(20, Number(e.target.value) || 8)
                              ),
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
                    <div className="space-y-1 sm:col-span-2">
                      <label className="text-xs font-medium text-[var(--ink-secondary)]">
                        Заборона на країн-учасниць у телеголосуванні (шт.)
                      </label>
                      <div className="flex flex-wrap items-center gap-3">
                        <input
                          type="number"
                          min={0}
                          max={20}
                          value={settingsDraft.teleBlockedCount}
                          onChange={(e) =>
                            setSettingsDraft({
                              ...settingsDraft,
                              teleBlockedCount: Math.max(
                                0,
                                Math.min(20, Math.floor(Number(e.target.value) || 0))
                              ),
                            })
                          }
                          className="min-input w-28 px-3 py-2 text-sm font-tabular"
                        />
                        <span className="text-[11px] text-[var(--ink-muted)] leading-relaxed flex-1 min-w-[200px]">
                          Скільки країн-учасниць глядач має заборонити для голосування у своєму бюлетені (напр. 3, або 0 — без заборони).
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
            )}

            <div className="min-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--ink-muted)]">
                Зміни застосовуються одразу для всіх користувачів після збереження.
              </span>
              <button
                type="submit"
                disabled={saving}
                className="min-btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm cursor-pointer ml-auto"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Збереження...' : 'Зберегти всі налаштування'}
              </button>
            </div>
          </form>
        )}

        {/* ARCHIVE & RESET */}
        {section === 'archive' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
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
                    className="min-btn-primary px-4 py-2 text-sm cursor-pointer shrink-0"
                  >
                    Зберегти в архів
                  </button>
                </div>
              </div>

              <div className="min-card p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[var(--ink)]">
                  Скидання голосів
                </h2>
                {confirmResetScope ? (
                  <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 space-y-2.5">
                    <p className="text-xs font-bold text-[var(--danger)]">
                      Точно видалити всі оцінки (
                      {confirmResetScope === 'jury'
                        ? 'голоси журі'
                        : confirmResetScope === 'tele'
                          ? 'телеголоси'
                          : 'усі голоси журі та глядачів'}
                      )? Цю дію не можна скасувати.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const scope = confirmResetScope;
                          setConfirmResetScope(null);
                          try {
                            await resetVotes(scope);
                            notify(
                              'success',
                              'Скинуто',
                              scope === 'jury'
                                ? 'Голоси журі очищено.'
                                : scope === 'tele'
                                  ? 'Голоси глядачів очищено.'
                                  : 'Усі голоси очищено.'
                            );
                          } catch (err) {
                            notify(
                              'error',
                              'Помилка',
                              err instanceof Error ? err.message : 'Не вдалося очистити голоси.'
                            );
                          }
                        }}
                        className="min-btn-danger px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                      >
                        Так, видалити
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetScope(null)}
                        className="min-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
                      >
                        Скасувати
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setConfirmResetScope('jury')}
                      className="min-btn-danger px-3.5 py-2 text-xs cursor-pointer"
                    >
                      Очистити журі
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetScope('tele')}
                      className="min-btn-danger px-3.5 py-2 text-xs cursor-pointer"
                    >
                      Очистити телеголоси
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetScope('both')}
                      className="min-btn-danger px-3.5 py-2 text-xs cursor-pointer"
                    >
                      Очистити все
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Safe Telegram-only archive cleanup */}
            <div className="min-card p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[var(--ink)]">
                    Очищення архівів із Telegram
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5 leading-relaxed">
                    Із Telegram: <strong className="text-[var(--ink)] font-tabular">{telegramArchivesCount}</strong> · Вручну / проведені сезони (захищені):{' '}
                    <strong className="text-[var(--ok)] font-tabular">{manualArchivesCount}</strong>
                  </p>
                </div>
                {telegramArchivesCount > 0 && !confirmClearTgArchives && (
                  <button
                    type="button"
                    disabled={clearingTgArchives}
                    onClick={() => setConfirmClearTgArchives(true)}
                    className="min-btn-danger inline-flex items-center gap-2 px-4 py-2 text-xs cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Очистити лише Telegram ({telegramArchivesCount})</span>
                  </button>
                )}
              </div>

              {confirmClearTgArchives && (
                <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-[var(--danger)] leading-relaxed">
                    Ви точно хочете видалити всі архіви з Telegram ({telegramArchivesCount})? Вручну додані й проведені сезони ({manualArchivesCount}) залишаться недоторканими.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={clearingTgArchives}
                      onClick={async () => {
                        setClearingTgArchives(true);
                        try {
                          const deleted = await clearTelegramArchives();
                          setConfirmClearTgArchives(false);
                          notify(
                            'success',
                            'Telegram-архіви очищено',
                            `Видалено лише Telegram-сезонів: ${deleted}. Вручну додані й проведені сезони збережено.`
                          );
                        } catch (err) {
                          notify(
                            'error',
                            'Помилка',
                            err instanceof Error ? err.message : 'Не вдалося очистити Telegram-архіви.'
                          );
                        } finally {
                          setClearingTgArchives(false);
                        }
                      }}
                      className="min-btn-danger px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      {clearingTgArchives ? 'Видалення...' : 'Так, видалити'}
                    </button>
                    <button
                      type="button"
                      disabled={clearingTgArchives}
                      onClick={() => setConfirmClearTgArchives(false)}
                      className="min-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer"
                    >
                      Скасувати
                    </button>
                  </div>
                </div>
              )}
            </div>

            {archives.length > 0 && (
              <div className="min-card divide-y divide-[var(--border)]">
                {archives.map((a) => {
                  const isTg = isTelegramArchive(a);
                  return (
                    <div
                      key={a.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[var(--ink)]">{a.title}</span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                              isTg
                                ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                                : 'border-[var(--ok)]/40 bg-[var(--ok)]/10 text-[var(--ok)]'
                            }`}
                          >
                            {isTg ? 'Telegram' : 'Вручну / проведено'}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] mt-0.5">
                          Переможець: {a.winnerNameUk} · {a.winnerTotalPoints} балів
                        </div>
                      </div>
                      {confirmDeleteArchiveId === a.id ? (
                        <span className="inline-flex items-center gap-2 text-xs shrink-0">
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
                          className="text-xs text-[var(--danger)] hover:underline cursor-pointer shrink-0"
                        >
                          Видалити
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        </div>
      </div>
      )}
    </div>
  );
}
