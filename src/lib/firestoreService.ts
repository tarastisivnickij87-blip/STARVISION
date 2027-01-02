import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_COUNTRIES,
  DEFAULT_JURY_POINTS,
  DEFAULT_TELE_FIXED_60_8,
} from '../shared/defaults';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AppearanceConfig,
  AppUserRole,
  ArchiveSemifinal,
  ArchiveSemifinalEntry,
  ContestStage,
  ContestStageKind,
  ContestStatus,
  CountryHistoryRecord,
  EntryReview,
  FirestoreArchive,
  FirestoreCountry,
  FirestoreJuryStatus,
  FirestoreJuryVote,
  FirestoreTeleVote,
  FirestoreVotingCode,
  HallRecordTone,
  NewsCategory,
  PersistentContestConfig,
  QuizQuestion,
  ReactionKey,
  ScheduleStatus,
  UserPublicProfile,
  VoteAllocation,
} from './firestoreTypes';
import { normalizeIsoAlpha2 } from './countryIsoMap';
import { TelegramPost } from './telegramClient';
import { resolveCountryEntry } from './telegramSongParser';
import { DEFAULT_THEME_SETTINGS, normalizeHex, ThemeSettings } from './themes';

const clampStr = (val: string, max: number) => String(val ?? '').trim().slice(0, max);
const safeId = (raw: string) =>
  raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64) || `id_${Date.now().toString(36)}`;
const safeUid = (raw: string) => {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 128);
  if (!cleaned) {
    throw new Error('Недійсний ідентифікатор користувача.');
  }
  return cleaned;
};

export function makeDefaultConfig(): PersistentContestConfig {
  return {
    contestName: 'STAR VISION 09',
    mainTitle: 'STAR VISION 09 — Міжнародний музичний конкурс',
    slogan: 'Мінімалістична платформа для чесного голосування, кураторів та учасників',
    hostCity: 'Стамбул',
    hostCountry: 'Туреччина',
    hostCountryCode: 'TR',
    contestYear: '2026',
    headerNote: 'Сезон 2026',
    footerText: 'STAR VISION 09. Усі дані зберігаються у хмарній базі даних у реальному часі.',
    juryOpen: true,
    teleOpen: true,
    juryDeadline: '2026-12-31T23:59',
    teleDeadline: '2026-12-31T23:59',
    juryPoints: [...DEFAULT_JURY_POINTS],
    teleTotalPoints: 60,
    teleCountryCount: 8,
    teleMode: 'fixed',
    teleFixedDistribution: [...DEFAULT_TELE_FIXED_60_8],
    teleRestrictOwnCountry: true,
    blockTeleTopForJuryTop: true,
    teleRequireCode: false,
    teleBlockedCount: 3,
    resultsPublic: true,
    seeded: false,
    countdownEnabled: false,
    countdownTitle: 'Фінал конкурсу',
    countdownTarget: '',
    countdownFinishedText: 'Подія вже триває або розпочалась!',
    predictionsOpen: true,
    predictionsDeadline: '',
    activeStageId: '',
    ...DEFAULT_THEME_SETTINGS,
  };
}

export function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) => {
    const arr = new Uint8Array(len);
    crypto.getRandomValues(arr);
    let out = '';
    for (let i = 0; i < len; i++) out += chars[arr[i] % chars.length];
    return out;
  };
  return `SV09-${part(4)}-${part(4)}`;
}

// ---------- User Auth Profile Sync ----------
export async function ensureUserProfile(user: User): Promise<UserPublicProfile> {
  const pubRef = doc(db, 'usersPublic', user.uid);
  const privRef = doc(db, 'usersPrivate', user.uid);

  const isBootstrapped =
    Boolean(user.emailVerified) &&
    user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  try {
    const snap = await getDoc(pubRef);
    if (!snap.exists()) {
      const displayName = clampStr(user.displayName || user.email?.split('@')[0] || 'Учасник', 80);
      const nickname = clampStr(displayName.split(' ')[0] || 'Учасник', 50);
      const photoURL = clampStr(user.photoURL || '', 400);
      const role: AppUserRole = isBootstrapped ? 'admin' : 'participant';

      const batch = writeBatch(db);
      batch.set(pubRef, {
        uid: user.uid,
        displayName,
        nickname,
        photoURL,
        role,
        assignedCountryIds: [],
        active: true,
        notes: '',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(privRef, {
        uid: user.uid,
        email: clampStr(user.email || '', 160),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      const fresh = await getDoc(pubRef);
      return fresh.data() as UserPublicProfile;
    }

    // Keep private email fresh without triggering unnecessary public writes or repeated reads per reload
    const data = snap.data() as UserPublicProfile;
    const privSyncKey = `sv09_priv_sync_at_${user.uid}`;
    let skipPrivRead = false;
    try {
      const lastSync = Number(window.localStorage.getItem(privSyncKey) || '0');
      if (lastSync > 0 && Date.now() - lastSync < 24 * 60 * 60 * 1000) {
        skipPrivRead = true;
      }
    } catch {
      skipPrivRead = false;
    }

    if (!skipPrivRead) {
      const privSnap = await getDoc(privRef);
      if (!privSnap.exists() || privSnap.data()?.email !== user.email) {
        await setDoc(privRef, {
          uid: user.uid,
          email: clampStr(user.email || '', 160),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        window.localStorage.setItem(privSyncKey, String(Date.now()));
      } catch {
        // ignore storage errors
      }
    }

    // Ensure bootstrapped admin has admin role if somehow demoted on fresh init
    if (isBootstrapped && data.role !== 'admin') {
      await updateDoc(pubRef, {
        role: 'admin',
        updatedAt: serverTimestamp(),
      });
      return { ...data, role: 'admin' };
    }
    return data;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `usersPublic/${user.uid}`);
  }
}

export async function updateOwnNickname(uid: string, displayName: string, nickname: string) {
  const ref = doc(db, 'usersPublic', uid);
  try {
    await updateDoc(ref, {
      displayName: clampStr(displayName, 80) || 'Учасник',
      nickname: clampStr(nickname, 50) || 'Учасник',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  payload: {
    displayName: string;
    nickname: string;
    bio: string;
    favoriteCountryCode: string;
    telegramHandle: string;
  }
) {
  const ref = doc(db, 'usersPublic', uid);
  const cleanFav = clampStr(payload.favoriteCountryCode, 4)
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
  const cleanTg = clampStr(payload.telegramHandle.replace(/^@+/, ''), 60).replace(
    /[^a-zA-Z0-9_]/g,
    ''
  );
  try {
    await updateDoc(ref, {
      displayName: clampStr(payload.displayName, 80) || 'Учасник',
      nickname: clampStr(payload.nickname, 50) || 'Учасник',
      bio: clampStr(payload.bio, 300),
      favoriteCountryCode: cleanFav,
      telegramHandle: cleanTg,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${uid}`);
  }
}

// ---------- Admin: Manage Users & Curators ----------
export async function adminUpdateUserRole(
  uid: string,
  payload: {
    role: AppUserRole;
    assignedCountryIds: string[];
    blockedCountryIds?: string[];
    active: boolean;
    notes: string;
  }
) {
  const ref = doc(db, 'usersPublic', uid);
  try {
    await updateDoc(ref, {
      role: payload.role,
      assignedCountryIds: payload.assignedCountryIds.slice(0, 30),
      blockedCountryIds: (payload.blockedCountryIds || []).slice(0, 30),
      active: Boolean(payload.active),
      notes: clampStr(payload.notes, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `usersPublic/${uid}`);
  }
}

export async function adminDeleteUser(uid: string) {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'usersPublic', uid));
    batch.delete(doc(db, 'usersPrivate', uid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `usersPublic/${uid}`);
  }
}

// ---------- Config & Initial Setup ----------
export async function saveContestConfig(next: Omit<PersistentContestConfig, 'updatedAt'>) {
  const ref = doc(db, 'config', 'main');
  try {
    await setDoc(ref, {
      contestName: clampStr(next.contestName, 80) || 'STAR VISION 09',
      mainTitle: clampStr(next.mainTitle, 120) || 'STAR VISION 09',
      slogan: clampStr(next.slogan, 200),
      hostCity: clampStr(next.hostCity, 80),
      hostCountry: clampStr(next.hostCountry, 80),
      hostCountryCode: (() => {
        const cleaned = clampStr(next.hostCountryCode, 4).toUpperCase().replace(/[^A-Z]/g, '');
        return cleaned.length >= 2 ? cleaned : 'TR';
      })(),
      contestYear: clampStr(next.contestYear, 12),
      headerNote: clampStr(next.headerNote, 100),
      footerText: clampStr(next.footerText, 260),
      juryOpen: Boolean(next.juryOpen),
      teleOpen: Boolean(next.teleOpen),
      juryDeadline: clampStr(next.juryDeadline, 40),
      teleDeadline: clampStr(next.teleDeadline, 40),
      juryPoints: Array.from(
        new Set(
          next.juryPoints
            .map((n) => Math.floor(Number(n)))
            .filter((n) => Number.isFinite(n) && n > 0 && n <= 1000)
        )
      )
        .sort((a, b) => b - a)
        .slice(0, 100),
      teleTotalPoints: Math.max(1, Math.min(500, Math.floor(Number(next.teleTotalPoints) || 60))),
      teleCountryCount: Math.max(1, Math.min(20, Math.floor(Number(next.teleCountryCount) || 8))),
      teleMode: next.teleMode === 'flexible' ? 'flexible' : 'fixed',
      teleFixedDistribution: next.teleFixedDistribution
        .filter((n) => Number.isFinite(n) && n > 0)
        .slice(0, 20),
      teleRestrictOwnCountry: Boolean(next.teleRestrictOwnCountry),
      blockTeleTopForJuryTop: next.blockTeleTopForJuryTop !== false,
      teleRequireCode: Boolean(next.teleRequireCode),
      teleBlockedCount: Math.max(0, Math.min(20, Math.floor(Number(next.teleBlockedCount ?? 3)))),
      resultsPublic: Boolean(next.resultsPublic),
      seeded: Boolean(next.seeded),
      festiveMode: Boolean(next.festiveMode),
      themeSurfaceMode: next.themeSurfaceMode === 'dark' ? 'dark' : 'light',
      themePreset:
        clampStr(next.themePreset || 'minimal-crimson', 32)
          .toLowerCase()
          .replace(/[^a-z0-9-]/g, '') || 'custom',
      themeAccent: normalizeHex(next.themeAccent, DEFAULT_THEME_SETTINGS.themeAccent),
      themeBg: normalizeHex(next.themeBg, DEFAULT_THEME_SETTINGS.themeBg),
      themeSurface: normalizeHex(next.themeSurface, DEFAULT_THEME_SETTINGS.themeSurface),
      themeInk: normalizeHex(next.themeInk, DEFAULT_THEME_SETTINGS.themeInk),
      snowEnabled: Boolean(next.snowEnabled),
      lightsEnabled: Boolean(next.lightsEnabled),
      ornamentsEnabled: Boolean(next.ornamentsEnabled),
      countdownEnabled: Boolean(next.countdownEnabled),
      countdownTitle: clampStr(next.countdownTitle || '', 120),
      countdownTarget: clampStr(next.countdownTarget || '', 40),
      countdownFinishedText: clampStr(next.countdownFinishedText || '', 120),
      predictionsOpen: next.predictionsOpen !== false,
      predictionsDeadline: clampStr(next.predictionsDeadline || '', 40),
      activeStageId: next.activeStageId ? safeId(next.activeStageId) : '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/main');
  }
}

export const DEFAULT_APPEARANCE: Omit<AppearanceConfig, 'updatedAt'> = {
  bgImage: '',
  bgBlur: 18,
  bgOpacity: 0.42,
};

export async function saveAppearanceConfig(next: Omit<AppearanceConfig, 'updatedAt'>) {
  const ref = doc(db, 'appearance', 'main');
  const rawImg = String(next.bgImage ?? '').trim();
  const isValidImg =
    rawImg === '' ||
    /^https:\/\/[^\s"<>()]+$/i.test(rawImg) ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawImg);
  if (!isValidImg) {
    throw new Error('Оберіть файл PNG/JPG/WebP або коректне посилання https://');
  }
  if (rawImg.length > 300000) {
    throw new Error('Зображення занадто велике після стиснення. Спробуйте інше фото.');
  }
  const bgBlur = Math.max(0, Math.min(40, Math.round(Number(next.bgBlur) || 0)));
  const bgOpacity = Math.max(0, Math.min(1, Number(Number(next.bgOpacity).toFixed(2))));

  try {
    await setDoc(ref, {
      bgImage: rawImg,
      bgBlur,
      bgOpacity: Number.isFinite(bgOpacity) ? bgOpacity : 0.42,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'appearance/main');
  }
}

export async function saveThemeConfig(
  _current: PersistentContestConfig,
  theme: ThemeSettings
) {
  const ref = doc(db, 'config', 'main');
  try {
    await setDoc(
      ref,
      {
        festiveMode: Boolean(theme.festiveMode),
        themeSurfaceMode: theme.themeSurfaceMode === 'dark' ? 'dark' : 'light',
        themePreset:
          clampStr(theme.themePreset || 'minimal-crimson', 32)
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, '') || 'custom',
        themeAccent: normalizeHex(theme.themeAccent, DEFAULT_THEME_SETTINGS.themeAccent),
        themeBg: normalizeHex(theme.themeBg, DEFAULT_THEME_SETTINGS.themeBg),
        themeSurface: normalizeHex(theme.themeSurface, DEFAULT_THEME_SETTINGS.themeSurface),
        themeInk: normalizeHex(theme.themeInk, DEFAULT_THEME_SETTINGS.themeInk),
        snowEnabled: Boolean(theme.snowEnabled),
        lightsEnabled: Boolean(theme.lightsEnabled),
        ornamentsEnabled: Boolean(theme.ornamentsEnabled),
        seeded: true,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/main');
  }
}

export async function initializeCoreDatabase(adminUid: string) {
  try {
    const batch = writeBatch(db);
    let hasWrites = false;
    const configRef = doc(db, 'config', 'main');
    const configSnap = await getDoc(configRef);
    if (!configSnap.exists()) {
      batch.set(configRef, {
        ...makeDefaultConfig(),
        seeded: true,
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    const contestRef = doc(db, 'contests', 'starvision-09');
    const contestSnap = await getDoc(contestRef);
    if (!contestSnap.exists()) {
      batch.set(contestRef, {
        title: 'STAR VISION 09 — Головний сезон',
        year: '2026',
        hostCity: 'Стамбул',
        hostCountry: 'Туреччина',
        hostCountryCode: 'TR',
        description: 'Основний міжнародний музичний конкурс із живим голосуванням журі та глядачів.',
        status: 'active',
        visibility: 'public',
        startDate: '2026-12-01',
        deadline: '2026-12-31',
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      hasWrites = true;
    }

    if (hasWrites) {
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/main');
  }
}

export async function seedStarterCountries() {
  try {
    const batch = writeBatch(db);
    for (const c of DEFAULT_COUNTRIES.slice(0, 8)) {
      const ref = doc(db, 'countries', c.id);
      batch.set(ref, {
        id: c.id,
        code: c.code.toUpperCase().slice(0, 4),
        nameUk: clampStr(c.nameUk, 60),
        nameEn: clampStr(c.nameEn, 60),
        artist: clampStr(c.artist, 80),
        nickname: clampStr(c.nickname, 50),
        songTitle: clampStr(c.songTitle, 100),
        duration: clampStr(c.duration, 12),
        runningOrder: c.runningOrder,
        performanceInfoUk: clampStr(c.performanceInfoUk, 360),
        performanceInfo: clampStr(c.performanceInfo, 360),
        curatorUid: '',
        active: true,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'countries');
  }
}

// ---------- Countries CRUD ----------
export async function saveCountry(
  input: Omit<FirestoreCountry, 'updatedAt'> & { existingId?: string }
) {
  const resolved = resolveCountryEntry({
    code: input.code,
    nameUk: input.nameUk,
    nameEn: input.nameEn,
  });
  const cleanCodeRaw = resolved.code !== 'XX'
    ? resolved.code
    : normalizeIsoAlpha2(input.code).replace(/[^A-Z]/g, '').slice(0, 4);
  const cleanCode = cleanCodeRaw.length >= 2 ? cleanCodeRaw : 'XX';
  const id = input.existingId ? safeId(input.existingId) : safeId(input.id || cleanCode);
  const ref = doc(db, 'countries', id);
  const finalNameUk = (resolved.code !== 'XX' ? resolved.uk : clampStr(input.nameUk || input.nameEn, 60)) || cleanCode;
  const finalNameEn = (resolved.code !== 'XX' ? resolved.en : clampStr(input.nameEn || input.nameUk, 60)) || cleanCode;
  const cleanSongUrl = (() => {
    const raw = clampStr(input.songUrl || '', 400);
    return /^https:\/\/[^\s"<>()]+$/i.test(raw) ? raw : '';
  })();
  try {
    await setDoc(ref, {
      id,
      code: cleanCode,
      nameUk: clampStr(finalNameUk, 60),
      nameEn: clampStr(finalNameEn, 60),
      artist: clampStr(input.artist, 80),
      nickname: clampStr(input.nickname || input.artist, 50),
      songTitle: clampStr(input.songTitle, 100),
      duration: clampStr(input.duration || '03:00', 12),
      runningOrder: Math.max(1, Math.min(200, Math.floor(Number(input.runningOrder) || 1))),
      performanceInfoUk: clampStr(input.performanceInfoUk, 360),
      performanceInfo: clampStr(input.performanceInfo || input.performanceInfoUk, 360),
      songUrl: cleanSongUrl,
      curatorUid: clampStr(input.curatorUid || '', 128),
      active: input.active !== false,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `countries/${id}`);
  }
}

export async function saveRunningOrdersBatch(
  updates: Array<{ id: string; runningOrder: number }>
) {
  if (updates.length === 0) return;
  try {
    for (let i = 0; i < updates.length; i += 400) {
      const chunk = updates.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const item of chunk) {
        const ref = doc(db, 'countries', safeId(item.id));
        batch.update(ref, {
          runningOrder: Math.max(1, Math.min(200, Math.floor(item.runningOrder))),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'countries');
  }
}

export async function removeCountry(countryId: string) {
  try {
    await deleteDoc(doc(db, 'countries', countryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `countries/${countryId}`);
  }
}

// ---------- New Contests / Editions ----------
export async function saveContestEdition(input: {
  id?: string;
  title: string;
  year: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  description: string;
  status: ContestStatus;
  visibility: 'public' | 'draft';
  startDate: string;
  deadline: string;
  createdBy: string;
}) {
  const id = input.id ? safeId(input.id) : `contest_${Date.now().toString(36)}`;
  const ref = doc(db, 'contests', id);
  try {
    if (input.id) {
      await updateDoc(ref, {
        title: clampStr(input.title, 120),
        year: clampStr(input.year, 12),
        hostCity: clampStr(input.hostCity, 80),
        hostCountry: clampStr(input.hostCountry, 80),
        hostCountryCode: clampStr(input.hostCountryCode, 4).toUpperCase(),
        description: clampStr(input.description, 800),
        status: input.status,
        visibility: input.visibility,
        startDate: clampStr(input.startDate, 40),
        deadline: clampStr(input.deadline, 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        title: clampStr(input.title, 120),
        year: clampStr(input.year, 12),
        hostCity: clampStr(input.hostCity, 80),
        hostCountry: clampStr(input.hostCountry, 80),
        hostCountryCode: clampStr(input.hostCountryCode, 4).toUpperCase(),
        description: clampStr(input.description, 800),
        status: input.status,
        visibility: input.visibility,
        startDate: clampStr(input.startDate, 40),
        deadline: clampStr(input.deadline, 40),
        createdBy: input.createdBy,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `contests/${id}`);
  }
}

export async function deleteContestEdition(id: string) {
  try {
    await deleteDoc(doc(db, 'contests', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `contests/${id}`);
  }
}

// ---------- Contest News ----------
export async function saveNewsPost(input: {
  id?: string;
  title: string;
  body: string;
  category: NewsCategory;
  pinned: boolean;
  published: boolean;
  contestId: string;
  authorId: string;
  authorName: string;
}) {
  const id = input.id ? safeId(input.id) : `news_${Date.now().toString(36)}`;
  const ref = doc(db, 'news', id);
  try {
    if (input.id) {
      await updateDoc(ref, {
        title: clampStr(input.title, 140),
        body: clampStr(input.body, 2400),
        category: input.category,
        pinned: Boolean(input.pinned),
        published: Boolean(input.published),
        contestId: clampStr(input.contestId, 128),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        title: clampStr(input.title, 140),
        body: clampStr(input.body, 2400),
        category: input.category,
        pinned: Boolean(input.pinned),
        published: Boolean(input.published),
        contestId: clampStr(input.contestId, 128),
        authorId: input.authorId,
        authorName: clampStr(input.authorName, 80),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `news/${id}`);
  }
}

export async function deleteNewsPost(id: string) {
  try {
    await deleteDoc(doc(db, 'news', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `news/${id}`);
  }
}

// ---------- Jury Voting ----------
export async function submitJuryBallot(input: {
  fromCountryId: string;
  memberId: string;
  voterName: string;
  allocations: VoteAllocation[];
}) {
  const ref = doc(db, 'juryVotes', input.fromCountryId);
  const statusRef = doc(db, 'juryStatuses', input.fromCountryId);
  try {
    const existingSnap = await getDoc(ref);
    const batch = writeBatch(db);
    if (existingSnap.exists()) {
      batch.update(ref, {
        memberId: input.memberId,
        voterName: clampStr(input.voterName, 80),
        allocations: input.allocations,
        locked: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        fromCountryId: input.fromCountryId,
        memberId: input.memberId,
        voterName: clampStr(input.voterName, 80),
        allocations: input.allocations,
        locked: true,
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(statusRef, {
      countryId: input.fromCountryId,
      submitted: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `juryVotes/${input.fromCountryId}`);
  }
}

export async function toggleJuryBallotLock(fromCountryId: string, locked: boolean) {
  const ref = doc(db, 'juryVotes', fromCountryId);
  const statusRef = doc(db, 'juryStatuses', fromCountryId);
  try {
    const batch = writeBatch(db);
    batch.update(ref, {
      locked,
      updatedAt: serverTimestamp(),
    });
    batch.set(statusRef, {
      countryId: fromCountryId,
      submitted: locked,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `juryVotes/${fromCountryId}`);
  }
}

// ---------- Voting Codes & Televoting ----------
export async function generateVotingCodes(input: {
  count: number;
  label: string;
  homeCountryId: string;
  customCode?: string;
}): Promise<string[]> {
  const created: string[] = [];
  try {
    const batch = writeBatch(db);
    if (input.customCode && input.customCode.trim()) {
      const code = input.customCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
      batch.set(doc(db, 'votingCodes', code), {
        code,
        label: clampStr(input.label || 'Код глядача', 80),
        homeCountryId: clampStr(input.homeCountryId, 64),
        used: false,
        revoked: false,
        usedBy: '',
        usedAt: '',
        createdAt: serverTimestamp(),
      });
      created.push(code);
    } else {
      const qty = Math.max(1, Math.min(50, Math.floor(input.count)));
      for (let i = 0; i < qty; i++) {
        const code = randomCode();
        batch.set(doc(db, 'votingCodes', code), {
          code,
          label: clampStr(input.label || 'Партія кодів', 80),
          homeCountryId: clampStr(input.homeCountryId, 64),
          used: false,
          revoked: false,
          usedBy: '',
          usedAt: '',
          createdAt: serverTimestamp(),
        });
        created.push(code);
      }
    }
    await batch.commit();
    return created;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'votingCodes');
  }
}

export async function toggleVotingCodeRevoked(code: string, revoked: boolean) {
  try {
    await updateDoc(doc(db, 'votingCodes', code), { revoked });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `votingCodes/${code}`);
  }
}

export async function deleteVotingCode(code: string) {
  try {
    await deleteDoc(doc(db, 'votingCodes', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `votingCodes/${code}`);
  }
}

export async function verifyVotingCodeDoc(rawCode: string): Promise<FirestoreVotingCode> {
  const code = rawCode.trim().toUpperCase().replace(/\s+/g, '');
  if (!code || !/^[A-Z0-9_-]{4,32}$/.test(code)) {
    throw new Error('Невірний формат коду голосування.');
  }
  try {
    const snap = await getDoc(doc(db, 'votingCodes', code));
    if (!snap.exists()) throw new Error('Код не знайдено.');
    const data = snap.data() as FirestoreVotingCode;
    if (data.revoked) throw new Error('Цей код відкликано адміністратором.');
    if (data.used) throw new Error('Цей код уже використано.');
    return data;
  } catch (err) {
    if (err instanceof Error && !err.message.includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, `votingCodes/${code}`);
  }
}

export async function submitTeleVoteAtomic(input: {
  code: string;
  homeCountryId: string;
  voterLabel: string;
  allocations: VoteAllocation[];
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Увійдіть через Google, щоб проголосувати.');
  const code = input.code.trim().toUpperCase();
  const voteId = `tele_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'votingCodes', code), {
      used: true,
      usedBy: uid,
      usedAt: new Date().toISOString().slice(0, 40),
    });
    batch.set(doc(db, 'teleVotes', voteId), {
      code,
      homeCountryId: clampStr(input.homeCountryId, 64),
      voterId: uid,
      voterLabel: clampStr(input.voterLabel || 'Глядач', 80),
      allocations: input.allocations,
      submittedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `teleVotes/${voteId}`);
  }
}

export async function submitOpenTeleVote(input: {
  voterLabel: string;
  blockedCountryIds: string[];
  allocations: VoteAllocation[];
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Увійдіть через Google, щоб проголосувати.');
  const voteId = `open_${uid}`;
  const cleanBlocked = Array.from(
    new Set(input.blockedCountryIds.map((id) => clampStr(id, 64)).filter(Boolean))
  ).slice(0, 20);
  try {
    await setDoc(doc(db, 'teleVotes', voteId), {
      code: 'OPEN',
      homeCountryId: cleanBlocked[0] || '',
      blockedCountryIds: cleanBlocked,
      voterId: uid,
      voterLabel: clampStr(input.voterLabel || 'Глядач', 80),
      allocations: input.allocations,
      submittedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `teleVotes/${voteId}`);
  }
}

// ---------- Archives ----------
export async function archiveCurrentResults(payload: Omit<FirestoreArchive, 'id' | 'archivedAt'>) {
  const id = `arch_${Date.now().toString(36)}`;
  try {
    await setDoc(doc(db, 'archives', id), {
      ...payload,
      title: clampStr(payload.title, 120),
      public: true,
      archivedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `archives/${id}`);
  }
}

function sanitizeStandingsList(
  standings: FirestoreArchive['standings']
): FirestoreArchive['standings'] {
  const isPlaceholderArtist = (val: string) =>
    !val || /^(?:—|–|-|артист|учасник|виконавець|невідомий артист|artist|entry)$/i.test(val.trim());
  const isPlaceholderSong = (val: string) =>
    !val || /^(?:—|–|-|пісня|нова заявка|заявка сезону|участь сезону|song|track|entry|виступ у фіналі)$/i.test(val.trim());

  const mergedByCode = new Map<string, FirestoreArchive['standings'][number]>();
  const ordered: FirestoreArchive['standings'] = [];

  for (const s of standings) {
    const resolved = resolveCountryEntry({
      code: s.code,
      nameUk: s.nameUk,
      nameEn: s.nameEn,
    });
    const code = resolved.code !== 'XX'
      ? resolved.code
      : normalizeIsoAlpha2(s.code).replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
    const juryPoints = Math.max(0, Math.round(Number(s.juryPoints) || 0));
    const telePoints = Math.max(0, Math.round(Number(s.telePoints) || 0));
    const rawTotal = Number(s.totalPoints);
    const totalPoints = Number.isFinite(rawTotal) && rawTotal >= 0
      ? Math.round(rawTotal)
      : juryPoints + telePoints;

    const row: FirestoreArchive['standings'][number] = {
      rank: Math.max(1, Math.min(200, Math.round(Number(s.rank) || 1))),
      countryId: code !== 'XX' ? code.toLowerCase() : clampStr(s.countryId, 64) || 'xx',
      code,
      nameUk: clampStr(resolved.code !== 'XX' ? resolved.uk : s.nameUk, 60) || 'Учасник',
      nameEn: clampStr(resolved.code !== 'XX' ? resolved.en : s.nameEn, 60) || 'Entry',
      artist: clampStr(s.artist, 80) || 'Артист',
      songTitle: clampStr(s.songTitle, 100) || 'Пісня',
      juryPoints,
      telePoints,
      totalPoints,
    };

    if (code !== 'XX') {
      const existing = mergedByCode.get(code);
      if (existing) {
        existing.rank = Math.min(existing.rank, row.rank);
        existing.juryPoints = Math.max(existing.juryPoints, row.juryPoints);
        existing.telePoints = Math.max(existing.telePoints, row.telePoints);
        existing.totalPoints = Math.max(existing.totalPoints, row.totalPoints);
        if (isPlaceholderArtist(existing.artist) && !isPlaceholderArtist(row.artist)) {
          existing.artist = row.artist;
        }
        if (isPlaceholderSong(existing.songTitle) && !isPlaceholderSong(row.songTitle)) {
          existing.songTitle = row.songTitle;
        }
        continue;
      }
      mergedByCode.set(code, row);
    }
    ordered.push(row);
  }

  return ordered.slice(0, 60);
}

function sanitizeSemifinalEntriesList(
  entries: ArchiveSemifinalEntry[]
): ArchiveSemifinalEntry[] {
  const mergedByCode = new Map<string, ArchiveSemifinalEntry>();
  const ordered: ArchiveSemifinalEntry[] = [];

  for (const s of entries) {
    const resolved = resolveCountryEntry({
      code: s.code,
      nameUk: s.nameUk,
      nameEn: s.nameEn,
    });
    const code = resolved.code !== 'XX'
      ? resolved.code
      : normalizeIsoAlpha2(s.code).replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
    const juryPoints = Math.max(0, Math.round(Number(s.juryPoints) || 0));
    const telePoints = Math.max(0, Math.round(Number(s.telePoints) || 0));
    const rawTotal = Number(s.totalPoints);
    const totalPoints = Number.isFinite(rawTotal) && rawTotal >= 0
      ? Math.round(rawTotal)
      : juryPoints + telePoints;

    const row: ArchiveSemifinalEntry = {
      rank: Math.max(1, Math.min(200, Math.round(Number(s.rank) || 1))),
      countryId: code !== 'XX' ? code.toLowerCase() : clampStr(s.countryId, 64) || 'xx',
      code,
      nameUk: clampStr(resolved.code !== 'XX' ? resolved.uk : s.nameUk, 60) || 'Учасник',
      nameEn: clampStr(resolved.code !== 'XX' ? resolved.en : s.nameEn, 60) || 'Entry',
      artist: clampStr(s.artist, 80),
      songTitle: clampStr(s.songTitle, 100),
      juryPoints,
      telePoints,
      totalPoints,
      qualified: Boolean(s.qualified),
    };

    if (code !== 'XX') {
      if (mergedByCode.has(code)) continue;
      mergedByCode.set(code, row);
    }
    ordered.push(row);
  }

  return ordered
    .sort((a, b) => a.rank - b.rank || b.totalPoints - a.totalPoints)
    .slice(0, 60);
}

function sanitizeSemifinalsList(semifinals?: ArchiveSemifinal[]): ArchiveSemifinal[] {
  if (!Array.isArray(semifinals)) return [];
  const usedIds = new Set<string>();
  const out: ArchiveSemifinal[] = [];

  for (let i = 0; i < semifinals.length && out.length < 8; i++) {
    const sf = semifinals[i];
    if (!sf) continue;
    let id = safeId(sf.id || `sf_${i + 1}`);
    if (!id) id = `sf_${i + 1}`;
    while (usedIds.has(id)) {
      id = `${id.slice(0, 56)}_${out.length + 1}`;
    }
    usedIds.add(id);

    const title = clampStr(sf.title, 80) || `Півфінал ${out.length + 1}`;
    const qualifiersCount = Math.max(0, Math.min(60, Math.round(Number(sf.qualifiersCount) || 0)));
    const entries = sanitizeSemifinalEntriesList(Array.isArray(sf.entries) ? sf.entries : []);

    out.push({
      id,
      title,
      qualifiersCount,
      entries,
    });
  }

  return out;
}

export async function createArchiveWithId(
  customId: string,
  payload: Omit<FirestoreArchive, 'id' | 'archivedAt'>
) {
  const id = safeId(customId);
  const ref = doc(db, 'archives', id);
  const standings = sanitizeStandingsList(payload.standings);
  const computedWinner = pickWinnerFromStandings(standings);
  const winnerCountryId = computedWinner.winnerCountryId || clampStr(payload.winnerCountryId, 64);
  const winnerCode = computedWinner.winnerCode || normalizeIsoAlpha2(payload.winnerCode).replace(/[^A-Z]/g, '').slice(0, 4);
  const winnerNameUk = computedWinner.winnerNameUk || clampStr(payload.winnerNameUk, 60);
  const winnerNameEn = computedWinner.winnerNameEn || clampStr(payload.winnerNameEn, 60);
  const winnerArtist = computedWinner.winnerArtist || clampStr(payload.winnerArtist, 80);
  const winnerSong = computedWinner.winnerSong || clampStr(payload.winnerSong, 100);
  const winnerTotalPoints = standings.length > 0
    ? computedWinner.winnerTotalPoints
    : Math.max(0, Math.round(Number(payload.winnerTotalPoints) || 0));

  const baseData: Record<string, unknown> = {
    title: clampStr(payload.title, 120) || 'Архівний сезон',
    contestName: clampStr(payload.contestName, 80) || 'STAR VISION',
    contestYear: clampStr(payload.contestYear, 12),
    hostCity: clampStr(payload.hostCity, 80),
    hostCountry: clampStr(payload.hostCountry, 80),
    winnerCountryId,
    winnerCode,
    winnerNameUk,
    winnerNameEn,
    winnerArtist,
    winnerSong,
    winnerTotalPoints,
    standings,
    juryBallotsCount: Math.max(0, Math.round(Number(payload.juryBallotsCount) || 0)),
    teleBallotsCount: Math.max(0, Math.round(Number(payload.teleBallotsCount) || 0)),
    public: Boolean(payload.public),
  };
  if (payload.semifinals !== undefined) {
    baseData.semifinals = sanitizeSemifinalsList(payload.semifinals);
  }
  let isUpdate = false;
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      isUpdate = true;
      await updateDoc(ref, baseData);
    } else {
      await setDoc(ref, {
        ...baseData,
        archivedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `archives/${id}`);
  }
}

function pickWinnerFromStandings(standings: FirestoreArchive['standings']) {
  if (standings.length === 0) {
    return {
      winnerCountryId: '',
      winnerCode: '',
      winnerNameUk: '',
      winnerNameEn: '',
      winnerArtist: '',
      winnerSong: '',
      winnerTotalPoints: 0,
    };
  }
  const sorted = [...standings].sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return b.totalPoints - a.totalPoints;
  });
  const w = sorted[0];
  return {
    winnerCountryId: w.countryId,
    winnerCode: w.code,
    winnerNameUk: w.nameUk,
    winnerNameEn: w.nameEn,
    winnerArtist: w.artist,
    winnerSong: w.songTitle,
    winnerTotalPoints: w.totalPoints,
  };
}

export async function updateArchiveDetails(
  archiveId: string,
  payload: {
    title: string;
    contestName: string;
    contestYear: string;
    hostCity: string;
    hostCountry: string;
    standings: FirestoreArchive['standings'];
    semifinals?: ArchiveSemifinal[];
    juryBallotsCount: number;
    teleBallotsCount: number;
    public: boolean;
    contestDate?: string;
    sortOrder?: number;
  }
) {
  const id = safeId(archiveId);
  const standings = sanitizeStandingsList(payload.standings);
  const winner = pickWinnerFromStandings(standings);
  const updateData: Record<string, unknown> = {
    title: clampStr(payload.title, 120) || 'Архівний сезон',
    contestName: clampStr(payload.contestName, 80) || 'STAR VISION',
    contestYear: clampStr(payload.contestYear, 12),
    hostCity: clampStr(payload.hostCity, 80),
    hostCountry: clampStr(payload.hostCountry, 80),
    ...winner,
    standings,
    juryBallotsCount: Math.max(0, Math.round(Number(payload.juryBallotsCount) || 0)),
    teleBallotsCount: Math.max(0, Math.round(Number(payload.teleBallotsCount) || 0)),
    public: Boolean(payload.public),
  };
  if (payload.semifinals !== undefined) {
    updateData.semifinals = sanitizeSemifinalsList(payload.semifinals);
  }
  if (payload.contestDate !== undefined) {
    updateData.contestDate = clampStr(payload.contestDate, 64);
  }
  if (typeof payload.sortOrder === 'number' && Number.isFinite(payload.sortOrder)) {
    updateData.sortOrder = Math.max(0, Math.min(999, Math.round(payload.sortOrder)));
  }
  try {
    await updateDoc(doc(db, 'archives', id), updateData);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `archives/${id}`);
  }
}

export async function updateArchiveStandingRow(
  archive: FirestoreArchive,
  standingIndex: number,
  patch: Partial<FirestoreArchive['standings'][number]>
) {
  if (standingIndex < 0 || standingIndex >= archive.standings.length) {
    throw new Error('Запис учасника не знайдено в архіві.');
  }
  const nextStandings = archive.standings.map((row, idx) =>
    idx === standingIndex ? { ...row, ...patch } : row
  );
  await updateArchiveDetails(archive.id, {
    title: archive.title,
    contestName: archive.contestName,
    contestYear: archive.contestYear,
    hostCity: archive.hostCity,
    hostCountry: archive.hostCountry,
    standings: nextStandings,
    juryBallotsCount: archive.juryBallotsCount,
    teleBallotsCount: archive.teleBallotsCount,
    public: archive.public,
  });
}

export async function createManualArchive(payload: {
  title: string;
  contestName: string;
  contestYear: string;
  hostCity: string;
  hostCountry: string;
  standings: FirestoreArchive['standings'];
  semifinals?: ArchiveSemifinal[];
  juryBallotsCount: number;
  teleBallotsCount: number;
  public: boolean;
  contestDate?: string;
  sortOrder?: number;
}): Promise<string> {
  const id = `arch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const standings = sanitizeStandingsList(payload.standings);
  const winner = pickWinnerFromStandings(standings);
  const data: Record<string, unknown> = {
    title: clampStr(payload.title, 120) || 'Архівний сезон',
    contestName: clampStr(payload.contestName, 80) || 'STAR VISION',
    contestYear: clampStr(payload.contestYear, 12),
    hostCity: clampStr(payload.hostCity, 80),
    hostCountry: clampStr(payload.hostCountry, 80),
    ...winner,
    standings,
    juryBallotsCount: Math.max(0, Math.round(Number(payload.juryBallotsCount) || 0)),
    teleBallotsCount: Math.max(0, Math.round(Number(payload.teleBallotsCount) || 0)),
    public: Boolean(payload.public),
    archivedAt: serverTimestamp(),
  };
  if (payload.semifinals !== undefined) {
    data.semifinals = sanitizeSemifinalsList(payload.semifinals);
  }
  if (payload.contestDate !== undefined) {
    data.contestDate = clampStr(payload.contestDate, 64);
  }
  if (typeof payload.sortOrder === 'number' && Number.isFinite(payload.sortOrder)) {
    data.sortOrder = Math.max(0, Math.min(999, Math.round(payload.sortOrder)));
  }
  try {
    await setDoc(doc(db, 'archives', id), data);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `archives/${id}`);
  }
}

export function isTelegramArchive(archive: Pick<FirestoreArchive, 'id'>): boolean {
  return typeof archive.id === 'string' && archive.id.startsWith('tg_arch_');
}

export async function updateArchiveDesignImage(archiveId: string, designImageUrl: string) {
  const id = safeId(archiveId);
  const rawImg = String(designImageUrl ?? '').trim();
  const isValidImg =
    rawImg === '' ||
    /^https:\/\/[^\s"<>()]+$/i.test(rawImg) ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(rawImg);
  if (!isValidImg) {
    throw new Error('Оберіть файл JPG/PNG/WebP або коректне посилання https://');
  }
  if (rawImg.length > 300000) {
    throw new Error('Зображення занадто велике після стиснення. Спробуйте інше фото.');
  }
  try {
    await updateDoc(doc(db, 'archives', id), {
      designImageUrl: rawImg,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `archives/${id}`);
  }
}

export async function saveSeasonsOrder(
  items: Array<{ archiveId?: string; historyId?: string; sortOrder: number }>
) {
  if (items.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const item of items) {
      const safeOrder = Math.max(0, Math.min(999, Math.round(item.sortOrder)));
      if (item.archiveId) {
        batch.update(doc(db, 'archives', safeId(item.archiveId)), {
          sortOrder: safeOrder,
        });
      }
      if (item.historyId) {
        batch.update(doc(db, 'contestHistory', safeId(item.historyId)), {
          sortOrder: safeOrder,
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'archives/sortOrder');
  }
}

export async function deleteArchive(id: string) {
  try {
    await deleteDoc(doc(db, 'archives', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `archives/${id}`);
  }
}

/**
 * Deletes ONLY archives imported from Telegram (id starting with "tg_arch_").
 * Manually created archives and conducted/live seasons are strictly untouched.
 */
export async function deleteTelegramOnlyArchives(
  archives: Array<Pick<FirestoreArchive, 'id'>>
): Promise<number> {
  const targets = archives.filter((a) => isTelegramArchive(a)).map((a) => a.id);
  if (targets.length === 0) return 0;

  let deleted = 0;
  try {
    const chunkSize = 400;
    for (let i = 0; i < targets.length; i += chunkSize) {
      const chunk = targets.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      for (const id of chunk) {
        batch.delete(doc(db, 'archives', id));
      }
      await batch.commit();
      deleted += chunk.length;
    }
    return deleted;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'archives');
  }
}

// ---------- Full Contest History Archive ----------
export async function saveContestHistory(input: {
  id?: string;
  archiveId: string;
  contestName: string;
  edition: string;
  year: string;
  slogan: string;
  hostCity: string;
  hostCountry: string;
  hostCountryCode: string;
  stages: string;
  brandingNotes: string;
  trophyTitle: string;
  keyMoments: string;
  participantsSummary: string;
  public: boolean;
  contestDate?: string;
  sortOrder?: number;
}) {
  const id = input.id ? safeId(input.id) : `hist_${Date.now().toString(36)}`;
  const data: Record<string, unknown> = {
    archiveId: clampStr(input.archiveId, 128),
    contestName: clampStr(input.contestName, 100) || 'STAR VISION',
    edition: clampStr(input.edition, 32),
    year: clampStr(input.year, 12),
    slogan: clampStr(input.slogan, 200),
    hostCity: clampStr(input.hostCity, 80),
    hostCountry: clampStr(input.hostCountry, 80),
    hostCountryCode: clampStr(input.hostCountryCode, 4).toUpperCase(),
    stages: clampStr(input.stages, 400),
    brandingNotes: clampStr(input.brandingNotes, 500),
    trophyTitle: clampStr(input.trophyTitle, 120),
    keyMoments: clampStr(input.keyMoments, 1200),
    participantsSummary: clampStr(input.participantsSummary, 600),
    public: Boolean(input.public),
    updatedAt: serverTimestamp(),
  };
  if (input.contestDate !== undefined) {
    data.contestDate = clampStr(input.contestDate, 64);
  }
  if (typeof input.sortOrder === 'number' && Number.isFinite(input.sortOrder)) {
    data.sortOrder = Math.max(0, Math.min(999, Math.round(input.sortOrder)));
  }
  try {
    await setDoc(doc(db, 'contestHistory', id), data);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `contestHistory/${id}`);
  }
}

export async function deleteContestHistory(id: string) {
  try {
    await deleteDoc(doc(db, 'contestHistory', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `contestHistory/${id}`);
  }
}

// ---------- Country Histories ----------
export async function saveCountryHistory(input: {
  countryId: string;
  code: string;
  nameUk: string;
  nameEn: string;
  debutYear: string;
  broadcaster: string;
  profileNotes: string;
  milestones: string;
  bestResultNote: string;
  public: boolean;
}) {
  const cleanCode = input.code.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const countryId = safeId(input.countryId || cleanCode);
  try {
    await setDoc(doc(db, 'countryHistories', countryId), {
      countryId,
      code: cleanCode.length >= 2 ? cleanCode : 'XX',
      nameUk: clampStr(input.nameUk || input.nameEn, 60) || cleanCode,
      nameEn: clampStr(input.nameEn || input.nameUk, 60),
      debutYear: clampStr(input.debutYear, 12),
      broadcaster: clampStr(input.broadcaster, 120),
      profileNotes: clampStr(input.profileNotes, 1000),
      milestones: clampStr(input.milestones, 1200),
      bestResultNote: clampStr(input.bestResultNote, 200),
      public: Boolean(input.public),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `countryHistories/${countryId}`);
  }
}

export async function deleteCountryHistory(countryId: string) {
  try {
    await deleteDoc(doc(db, 'countryHistories', countryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `countryHistories/${countryId}`);
  }
}

export async function resetVotes(scope: 'jury' | 'tele' | 'both') {
  try {
    const refs: ReturnType<typeof doc>[] = [];
    if (scope === 'jury' || scope === 'both') {
      const snaps = await getDocs(query(collection(db, 'juryVotes'), limit(450)));
      snaps.forEach((d) => refs.push(d.ref));
      const statusSnaps = await getDocs(query(collection(db, 'juryStatuses'), limit(450)));
      statusSnaps.forEach((d) => refs.push(d.ref));
    }
    if (scope === 'tele' || scope === 'both') {
      const snaps = await getDocs(query(collection(db, 'teleVotes'), limit(450)));
      snaps.forEach((d) => refs.push(d.ref));
    }
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'votes');
  }
}

export async function fetchUsersPrivateEmails(): Promise<Record<string, string>> {
  try {
    const snaps = await getDocs(query(collection(db, 'usersPrivate'), limit(200)));
    const map: Record<string, string> = {};
    snaps.forEach((d) => {
      const data = d.data();
      if (data?.uid && data?.email) map[data.uid] = String(data.email);
    });
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'usersPrivate');
  }
}

export async function fetchVotingCodesList(): Promise<FirestoreVotingCode[]> {
  try {
    const snaps = await getDocs(
      query(collection(db, 'votingCodes'), orderBy('createdAt', 'desc'), limit(200))
    );
    return snaps.docs.map((d) => d.data() as FirestoreVotingCode);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'votingCodes');
  }
}

export async function fetchAllPublicUsersForAdmin(): Promise<UserPublicProfile[]> {
  try {
    const snaps = await getDocs(query(collection(db, 'usersPublic'), limit(200)));
    return snaps.docs.map((d) => d.data() as UserPublicProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'usersPublic');
  }
}

export async function fetchActiveCurators(): Promise<UserPublicProfile[]> {
  try {
    const snaps = await getDocs(
      query(collection(db, 'usersPublic'), where('active', '==', true), limit(100))
    );
    return snaps.docs.map((d) => d.data() as UserPublicProfile);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'usersPublic');
  }
}

// ---------- Entry Emoji Reaction Wall ----------
export async function toggleEntryReaction(
  rawEntryKey: string,
  reaction: ReactionKey,
  uid: string
): Promise<{ fire: boolean; cry: boolean; shock: boolean }> {
  const entryKey = safeId(rawEntryKey) || 'entry';
  const counterRef = doc(db, 'entryReactions', entryKey);
  const voteRef = doc(db, 'entryReactions', entryKey, 'votes', uid);
  try {
    return await runTransaction(db, async (tx) => {
      const [counterSnap, voteSnap] = await Promise.all([tx.get(counterRef), tx.get(voteRef)]);
      const prevCounts = counterSnap.exists()
        ? (counterSnap.data() as { fire?: number; cry?: number; shock?: number })
        : { fire: 0, cry: 0, shock: 0 };
      const prevVote = voteSnap.exists()
        ? (voteSnap.data() as { fire?: boolean; cry?: boolean; shock?: boolean })
        : { fire: false, cry: false, shock: false };

      const nextVote = {
        fire: Boolean(prevVote.fire),
        cry: Boolean(prevVote.cry),
        shock: Boolean(prevVote.shock),
      };
      const turningOn = !nextVote[reaction];
      nextVote[reaction] = turningOn;

      const delta = turningOn ? 1 : -1;
      const nextCounts = {
        fire: Math.max(0, Math.min(1000000, Number(prevCounts.fire || 0) + (reaction === 'fire' ? delta : 0))),
        cry: Math.max(0, Math.min(1000000, Number(prevCounts.cry || 0) + (reaction === 'cry' ? delta : 0))),
        shock: Math.max(0, Math.min(1000000, Number(prevCounts.shock || 0) + (reaction === 'shock' ? delta : 0))),
        updatedAt: serverTimestamp(),
      };

      tx.set(counterRef, nextCounts);
      tx.set(voteRef, {
        ...nextVote,
        updatedAt: serverTimestamp(),
      });
      return nextVote;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `entryReactions/${entryKey}`);
  }
}

export async function fetchUserReactionVote(
  rawEntryKey: string,
  uid: string
): Promise<{ fire: boolean; cry: boolean; shock: boolean }> {
  const entryKey = safeId(rawEntryKey) || 'entry';
  try {
    const snap = await getDoc(doc(db, 'entryReactions', entryKey, 'votes', uid));
    if (!snap.exists()) return { fire: false, cry: false, shock: false };
    const d = snap.data() as { fire?: boolean; cry?: boolean; shock?: boolean };
    return { fire: Boolean(d.fire), cry: Boolean(d.cry), shock: Boolean(d.shock) };
  } catch {
    return { fire: false, cry: false, shock: false };
  }
}

// ---------- Schedule & Timeline Events ----------
export async function saveScheduleEvent(input: {
  id?: string;
  title: string;
  stage: string;
  dateLabel: string;
  startDate: string;
  endDate: string;
  status: ScheduleStatus;
  description: string;
  order: number;
  public: boolean;
}) {
  const id = input.id ? safeId(input.id) : `evt_${Date.now().toString(36)}`;
  try {
    await setDoc(doc(db, 'scheduleEvents', id), {
      title: clampStr(input.title, 120) || 'Етап конкурсу',
      stage: clampStr(input.stage, 60) || 'Етап',
      dateLabel: clampStr(input.dateLabel, 60) || 'TBA',
      startDate: clampStr(input.startDate, 40),
      endDate: clampStr(input.endDate, 40),
      status: input.status,
      description: clampStr(input.description, 500),
      order: Math.max(0, Math.min(100, Math.round(Number(input.order) || 0))),
      public: Boolean(input.public),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `scheduleEvents/${id}`);
  }
}

export async function deleteScheduleEvent(id: string) {
  try {
    await deleteDoc(doc(db, 'scheduleEvents', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `scheduleEvents/${id}`);
  }
}

// ---------- Hall of Fame Records (Admin overrides & custom records) ----------
export async function saveHallRecord(input: {
  id?: string;
  title: string;
  value: string;
  subtitle: string;
  countryCode: string;
  countryNameUk: string;
  tone: HallRecordTone;
  order: number;
  public: boolean;
}) {
  const id = input.id ? safeId(input.id) : `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const cleanCode = clampStr(input.countryCode, 4).toUpperCase().replace(/[^A-Z]/g, '');
  const tone: HallRecordTone = ['gold', 'accent', 'ok', 'warn'].includes(input.tone)
    ? input.tone
    : 'gold';
  try {
    await setDoc(doc(db, 'hallRecords', id), {
      title: clampStr(input.title, 80) || 'Рекорд',
      value: clampStr(input.value, 60) || '—',
      subtitle: clampStr(input.subtitle, 160),
      countryCode: cleanCode,
      countryNameUk: clampStr(input.countryNameUk, 60),
      tone,
      order: Math.max(0, Math.min(100, Math.round(Number(input.order) || 0))),
      public: Boolean(input.public),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `hallRecords/${id}`);
  }
}

export async function deleteHallRecord(id: string) {
  const safe = safeId(id);
  try {
    await deleteDoc(doc(db, 'hallRecords', safe));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `hallRecords/${safe}`);
  }
}

// ---------- Batch Repair for Existing Corrupted Countries & Archives ----------
export async function repairAllArchivesAndCountries(input: {
  archives: FirestoreArchive[];
  countries: FirestoreCountry[];
  countryHistories: CountryHistoryRecord[];
}): Promise<{
  updatedArchives: number;
  updatedCountries: number;
  updatedHistories: number;
}> {
  let updatedArchives = 0;
  let updatedCountries = 0;
  let updatedHistories = 0;

  for (const arch of input.archives) {
    const fixedStandings = sanitizeStandingsList(arch.standings);
    const hasSemifinals = Array.isArray(arch.semifinals) && arch.semifinals.length > 0;
    const fixedSemifinals = hasSemifinals ? sanitizeSemifinalsList(arch.semifinals) : undefined;
    const winner = pickWinnerFromStandings(fixedStandings);
    const standingsChanged =
      fixedStandings.length !== arch.standings.length ||
      fixedStandings.some((row, idx) => {
        const orig = arch.standings[idx];
        return (
          !orig ||
          orig.code !== row.code ||
          orig.nameUk !== row.nameUk ||
          orig.nameEn !== row.nameEn ||
          orig.countryId !== row.countryId
        );
      });
    const semifinalsChanged = Boolean(
      hasSemifinals &&
      fixedSemifinals &&
      arch.semifinals &&
      (
        fixedSemifinals.length !== arch.semifinals.length ||
        fixedSemifinals.some((sf, sIdx) => {
          const origSf = arch.semifinals?.[sIdx];
          if (!origSf || origSf.entries.length !== sf.entries.length) return true;
          return sf.entries.some((row, eIdx) => {
            const origRow = origSf.entries[eIdx];
            return (
              !origRow ||
              origRow.code !== row.code ||
              origRow.nameUk !== row.nameUk ||
              origRow.nameEn !== row.nameEn ||
              origRow.countryId !== row.countryId
            );
          });
        })
      )
    );
    const winnerChanged =
      winner.winnerCode !== arch.winnerCode ||
      winner.winnerNameUk !== arch.winnerNameUk ||
      winner.winnerCountryId !== arch.winnerCountryId;

    if (standingsChanged || semifinalsChanged || winnerChanged) {
      await updateArchiveDetails(arch.id, {
        title: arch.title,
        contestName: arch.contestName,
        contestYear: arch.contestYear,
        hostCity: arch.hostCity,
        hostCountry: arch.hostCountry,
        standings: fixedStandings,
        ...(semifinalsChanged && fixedSemifinals ? { semifinals: fixedSemifinals } : {}),
        juryBallotsCount: arch.juryBallotsCount,
        teleBallotsCount: arch.teleBallotsCount,
        public: arch.public,
      });
      updatedArchives += 1;
    }
  }

  for (const c of input.countries) {
    const resolved = resolveCountryEntry({
      code: c.code,
      nameUk: c.nameUk,
      nameEn: c.nameEn,
    });
    const nextCode = resolved.code !== 'XX'
      ? resolved.code
      : normalizeIsoAlpha2(c.code).replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
    const nextUk = resolved.code !== 'XX' ? resolved.uk : c.nameUk;
    const nextEn = resolved.code !== 'XX' ? resolved.en : c.nameEn;

    if (nextCode !== c.code || nextUk !== c.nameUk || nextEn !== c.nameEn) {
      await saveCountry({
        ...c,
        existingId: c.id,
        code: nextCode,
        nameUk: nextUk,
        nameEn: nextEn,
      });
      updatedCountries += 1;
    }
  }

  for (const h of input.countryHistories) {
    const resolved = resolveCountryEntry({
      code: h.code,
      nameUk: h.nameUk,
      nameEn: h.nameEn,
    });
    const nextCode = resolved.code !== 'XX'
      ? resolved.code
      : normalizeIsoAlpha2(h.code).replace(/[^A-Z]/g, '').slice(0, 4) || 'XX';
    const nextUk = resolved.code !== 'XX' ? resolved.uk : h.nameUk;
    const nextEn = resolved.code !== 'XX' ? resolved.en : h.nameEn;

    if (nextCode !== h.code || nextUk !== h.nameUk || nextEn !== h.nameEn) {
      await saveCountryHistory({
        ...h,
        code: nextCode,
        nameUk: nextUk,
        nameEn: nextEn,
      });
      updatedHistories += 1;
    }
  }

  return { updatedArchives, updatedCountries, updatedHistories };
}

// ---------- Persistent Telegram Channel Posts Mirror ----------
export async function saveTelegramPostsToFirestore(posts: TelegramPost[]): Promise<number> {
  if (!posts || posts.length === 0) return 0;
  const sliced = posts.slice(0, 200);
  let written = 0;

  for (let i = 0; i < sliced.length; i += 20) {
    const chunk = sliced.slice(i, i + 20);
    const batch = writeBatch(db);
    for (const p of chunk) {
      const msgId = Math.max(1, Math.floor(Number(p.messageId) || 0));
      if (!msgId) continue;
      const docId = `tg_${msgId}`;
      const cleanLinks = (Array.isArray(p.links) ? p.links : []).slice(0, 10).map((l) => ({
        label: clampStr(l.label || l.url || '', 120) || 'link',
        url: clampStr(l.url || '', 320),
      })).filter((l) => l.url.length > 0);

      const cleanMedia = (Array.isArray(p.media) ? p.media : []).slice(0, 12).map((m) => ({
        type: m.type,
        fileId: clampStr(m.fileId || '', 256),
        mimeType: clampStr(m.mimeType || '', 80),
        fileName: clampStr(m.fileName || '', 120),
        title: clampStr(m.title || '', 120),
        performer: clampStr(m.performer || '', 80),
        width: Number.isFinite(Number(m.width)) ? Math.max(0, Math.round(Number(m.width))) : 0,
        height: Number.isFinite(Number(m.height)) ? Math.max(0, Math.round(Number(m.height))) : 0,
        duration: Number.isFinite(Number(m.duration)) ? Math.max(0, Math.round(Number(m.duration))) : 0,
        proxyUrl: clampStr(m.proxyUrl || '', 400),
        thumbProxyUrl: clampStr(m.thumbProxyUrl || '', 400),
      })).filter((m) => m.proxyUrl.length > 0);

      batch.set(doc(db, 'telegramPosts', docId), {
        id: docId,
        messageId: msgId,
        mediaGroupId: clampStr(p.mediaGroupId || '', 64),
        channelUsername: clampStr(p.channelUsername || '', 64),
        postUrl: clampStr(p.postUrl || '', 240),
        text: clampStr(p.text || '', 4000),
        links: cleanLinks,
        media: cleanMedia,
        publishedAt: clampStr(p.publishedAt || new Date().toISOString(), 40),
        editedAt: clampStr(p.editedAt || '', 40),
        public: true,
        updatedAt: serverTimestamp(),
      });
      written += 1;
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'telegramPosts');
    }
  }
  return written;
}

// ---------- Persistent Predictions Tournament ----------
export async function saveUserPrediction(
  uid: string,
  payload: {
    displayName: string;
    photoURL: string;
    countryIds: string[];
    note: string;
  }
) {
  const cleanIds = Array.from(
    new Set(payload.countryIds.map((id) => clampStr(id, 64)).filter(Boolean))
  ).slice(0, 5);
  if (cleanIds.length === 0) {
    throw new Error('Оберіть хоча б одну країну для прогнозу.');
  }
  const exactUid = safeUid(uid);
  const ref = doc(db, 'predictions', exactUid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: clampStr(payload.displayName, 80) || 'Учасник',
        photoURL: clampStr(payload.photoURL, 400),
        countryIds: cleanIds,
        note: clampStr(payload.note, 160),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: exactUid,
        displayName: clampStr(payload.displayName, 80) || 'Учасник',
        photoURL: clampStr(payload.photoURL, 400),
        countryIds: cleanIds,
        note: clampStr(payload.note, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `predictions/${exactUid}`);
  }
}

export async function deleteUserPrediction(uid: string) {
  const exactUid = safeUid(uid);
  try {
    await deleteDoc(doc(db, 'predictions', exactUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `predictions/${exactUid}`);
  }
}

// ---------- Admin-Authored Quizzes ----------
export async function saveQuiz(input: {
  id?: string;
  title: string;
  description: string;
  questions: QuizQuestion[];
  published: boolean;
  createdBy: string;
}): Promise<string> {
  const id = input.id ? safeId(input.id) : `quiz_${Date.now().toString(36)}`;
  const cleanQuestions = input.questions
    .slice(0, 20)
    .map((q) => {
      const options = q.options
        .map((o) => clampStr(o, 160))
        .filter(Boolean)
        .slice(0, 6);
      const validOptions = options.length >= 2 ? options : ['Варіант A', 'Варіант B'];
      const correctIndex = Math.max(0, Math.min(validOptions.length - 1, Math.floor(Number(q.correctIndex) || 0)));
      return {
        text: clampStr(q.text, 260) || 'Питання вікторини',
        options: validOptions,
        correctIndex,
        explanation: clampStr(q.explanation || '', 300),
      };
    })
    .filter((q) => q.text.length > 0);

  if (cleanQuestions.length === 0) {
    throw new Error('Додайте хоча б одне питання до вікторини.');
  }

  const ref = doc(db, 'quizzes', id);
  try {
    const existing = input.id ? await getDoc(ref) : null;
    if (existing && existing.exists()) {
      await updateDoc(ref, {
        title: clampStr(input.title, 100) || 'Нова вікторина',
        description: clampStr(input.description, 300),
        questions: cleanQuestions,
        published: Boolean(input.published),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        title: clampStr(input.title, 100) || 'Нова вікторина',
        description: clampStr(input.description, 300),
        questions: cleanQuestions,
        published: Boolean(input.published),
        createdBy: clampStr(input.createdBy, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `quizzes/${id}`);
  }
}

export async function deleteQuiz(id: string) {
  const safe = safeId(id);
  try {
    await deleteDoc(doc(db, 'quizzes', safe));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `quizzes/${safe}`);
  }
}

// ---------- Entry Ratings (1-10) & Mini-Reviews (<=200 chars) ----------
export async function fetchEntryReviews(entryKey: string): Promise<EntryReview[]> {
  const safeKey = safeId(entryKey);
  try {
    const q = query(
      collection(db, 'entryReviews', safeKey, 'reviews'),
      where('rating', '>=', 1),
      where('rating', '<=', 10),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          entryKey: String(data.entryKey || safeKey),
          authorId: String(data.authorId || d.id),
          authorName: String(data.authorName || 'Учасник'),
          authorPhoto: String(data.authorPhoto || ''),
          rating: Math.max(1, Math.min(10, Math.round(Number(data.rating) || 1))),
          comment: String(data.comment || ''),
          createdAt: data.createdAt,
          updatedAt: data.updatedAt,
        };
      })
      .sort((a, b) => (b.updatedAt?.toMillis() || 0) - (a.updatedAt?.toMillis() || 0));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `entryReviews/${safeKey}/reviews`);
  }
}

export async function saveEntryReview(
  entryKey: string,
  uid: string,
  payload: {
    authorName: string;
    authorPhoto: string;
    rating: number;
    comment: string;
  }
): Promise<void> {
  const safeKey = safeId(entryKey);
  const exactUid = safeUid(uid);
  const rating = Math.max(1, Math.min(10, Math.round(Number(payload.rating) || 1)));
  const comment = clampStr(payload.comment, 200);
  const authorName = clampStr(payload.authorName, 80) || 'Учасник';
  const authorPhoto = clampStr(payload.authorPhoto, 400);
  const ref = doc(db, 'entryReviews', safeKey, 'reviews', exactUid);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        authorName,
        authorPhoto,
        rating,
        comment,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        entryKey: safeKey,
        authorId: exactUid,
        authorName,
        authorPhoto,
        rating,
        comment,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `entryReviews/${safeKey}/reviews/${exactUid}`);
  }
}

export async function deleteEntryReview(entryKey: string, uid: string): Promise<void> {
  const safeKey = safeId(entryKey);
  const exactUid = safeUid(uid);
  try {
    await deleteDoc(doc(db, 'entryReviews', safeKey, 'reviews', exactUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `entryReviews/${safeKey}/reviews/${exactUid}`);
  }
}

// ---------- Custom Contest Facts (Admin-Authored) ----------
export async function saveContestFact(input: {
  id?: string;
  label: string;
  value: string;
  detail: string;
  public: boolean;
}): Promise<string> {
  const id = input.id
    ? safeId(input.id)
    : `fact_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const label = clampStr(input.label, 100);
  const value = clampStr(input.value, 40) || 'ФАКТ';
  const detail = clampStr(input.detail, 400);

  if (!label) {
    throw new Error('Вкажіть заголовок або тему факту.');
  }

  try {
    await setDoc(doc(db, 'contestFacts', id), {
      label,
      value,
      detail,
      public: Boolean(input.public),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `contestFacts/${id}`);
  }
}

export async function deleteContestFact(id: string): Promise<void> {
  const safe = safeId(id);
  try {
    await deleteDoc(doc(db, 'contestFacts', safe));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `contestFacts/${safe}`);
  }
}

// ---------- Flexible Contest Stages (Semifinals, Second Chance, Golden Round, Final) ----------
const VALID_STAGE_KINDS: ContestStageKind[] = [
  'semifinal',
  'second_chance',
  'golden',
  'final',
  'custom',
];

export async function saveContestStage(input: {
  id?: string;
  title: string;
  kind: ContestStageKind;
  order: number;
  enabled: boolean;
  participantCountryIds: string[];
  voterCountryIds: string[];
  qualifiersCount: number;
  allowJury: boolean;
  allowTele: boolean;
  juryOpen: boolean;
  teleOpen: boolean;
  resultsPublic: boolean;
}): Promise<string> {
  const id = input.id
    ? safeId(input.id)
    : `stage_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
  const title = clampStr(input.title, 80);
  if (!title) {
    throw new Error('Вкажіть назву етапу (наприклад, «Півфінал 1» або «Золотий тур»).');
  }
  const kind: ContestStageKind = VALID_STAGE_KINDS.includes(input.kind) ? input.kind : 'custom';
  const participantCountryIds = Array.from(
    new Set(input.participantCountryIds.map((cid) => clampStr(cid, 64)).filter(Boolean))
  ).slice(0, 100);
  const voterCountryIds = Array.from(
    new Set(input.voterCountryIds.map((cid) => clampStr(cid, 64)).filter(Boolean))
  ).slice(0, 100);

  try {
    await setDoc(doc(db, 'stages', id), {
      id,
      title,
      kind,
      order: Math.max(0, Math.min(100, Math.round(Number(input.order) || 0))),
      enabled: Boolean(input.enabled),
      participantCountryIds,
      voterCountryIds,
      qualifiersCount: Math.max(0, Math.min(100, Math.round(Number(input.qualifiersCount) || 0))),
      allowJury: Boolean(input.allowJury),
      allowTele: Boolean(input.allowTele),
      juryOpen: Boolean(input.juryOpen),
      teleOpen: Boolean(input.teleOpen),
      resultsPublic: Boolean(input.resultsPublic),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stages/${id}`);
  }
}

export async function deleteContestStage(stageId: string): Promise<void> {
  const safe = safeId(stageId);
  try {
    const jurySnap = await getDocs(collection(db, 'stages', safe, 'juryVotes'));
    const teleSnap = await getDocs(collection(db, 'stages', safe, 'teleVotes'));
    const statusSnap = await getDocs(collection(db, 'stages', safe, 'juryStatuses'));
    const allRefs = [
      ...jurySnap.docs.map((d) => d.ref),
      ...teleSnap.docs.map((d) => d.ref),
      ...statusSnap.docs.map((d) => d.ref),
    ];
    for (let i = 0; i < allRefs.length; i += 400) {
      const batch = writeBatch(db);
      allRefs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'stages', safe));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `stages/${safe}`);
  }
}

export async function reorderContestStages(
  updates: Array<{ id: string; order: number }>
): Promise<void> {
  if (updates.length === 0) return;
  try {
    const batch = writeBatch(db);
    updates.slice(0, 50).forEach((item) => {
      batch.update(doc(db, 'stages', safeId(item.id)), {
        order: Math.max(0, Math.min(100, Math.round(item.order))),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'stages');
  }
}

export async function setActiveContestStage(stageId: string): Promise<void> {
  const safe = stageId.trim() ? safeId(stageId) : '';
  try {
    await updateDoc(doc(db, 'config', 'main'), {
      activeStageId: safe,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'config/main');
  }
}

export async function submitStageJuryBallot(
  stageId: string,
  input: {
    fromCountryId: string;
    memberId: string;
    voterName: string;
    allocations: VoteAllocation[];
  }
): Promise<void> {
  const safeStage = safeId(stageId);
  const safeFrom = safeId(input.fromCountryId);
  const ref = doc(db, 'stages', safeStage, 'juryVotes', safeFrom);
  const statusRef = doc(db, 'stages', safeStage, 'juryStatuses', safeFrom);
  try {
    const existingSnap = await getDoc(ref);
    const batch = writeBatch(db);
    if (existingSnap.exists()) {
      batch.update(ref, {
        memberId: input.memberId,
        voterName: clampStr(input.voterName, 80),
        allocations: input.allocations,
        locked: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(ref, {
        fromCountryId: safeFrom,
        memberId: input.memberId,
        voterName: clampStr(input.voterName, 80),
        allocations: input.allocations,
        locked: true,
        submittedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(statusRef, {
      countryId: safeFrom,
      submitted: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stages/${safeStage}/juryVotes/${safeFrom}`);
  }
}

export async function toggleStageJuryBallotLock(
  stageId: string,
  fromCountryId: string,
  locked: boolean
): Promise<void> {
  const safeStage = safeId(stageId);
  const safeFrom = safeId(fromCountryId);
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'stages', safeStage, 'juryVotes', safeFrom), {
      locked,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'stages', safeStage, 'juryStatuses', safeFrom), {
      countryId: safeFrom,
      submitted: locked,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `stages/${safeStage}/juryVotes/${safeFrom}`);
  }
}

export async function submitStageTeleVoteAtomic(
  stageId: string,
  input: {
    code: string;
    homeCountryId: string;
    voterLabel: string;
    allocations: VoteAllocation[];
  }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Увійдіть через Google, щоб проголосувати.');
  const safeStage = safeId(stageId);
  const code = input.code.trim().toUpperCase();
  const voteId = `tele_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'votingCodes', code), {
      used: true,
      usedBy: uid,
      usedAt: new Date().toISOString().slice(0, 40),
    });
    batch.set(doc(db, 'stages', safeStage, 'teleVotes', voteId), {
      code,
      homeCountryId: clampStr(input.homeCountryId, 64),
      voterId: uid,
      voterLabel: clampStr(input.voterLabel || 'Глядач', 80),
      allocations: input.allocations,
      submittedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `stages/${safeStage}/teleVotes/${voteId}`);
  }
}

export async function submitStageOpenTeleVote(
  stageId: string,
  input: {
    voterLabel: string;
    blockedCountryIds: string[];
    allocations: VoteAllocation[];
  }
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Увійдіть через Google, щоб проголосувати.');
  const safeStage = safeId(stageId);
  const voteId = `open_${uid}`;
  const cleanBlocked = Array.from(
    new Set(input.blockedCountryIds.map((id) => clampStr(id, 64)).filter(Boolean))
  ).slice(0, 20);
  try {
    await setDoc(doc(db, 'stages', safeStage, 'teleVotes', voteId), {
      code: 'OPEN',
      homeCountryId: cleanBlocked[0] || '',
      blockedCountryIds: cleanBlocked,
      voterId: uid,
      voterLabel: clampStr(input.voterLabel || 'Глядач', 80),
      allocations: input.allocations,
      submittedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `stages/${safeStage}/teleVotes/${voteId}`);
  }
}

export async function resetStageVotes(
  stageId: string,
  scope: 'jury' | 'tele' | 'both'
): Promise<number> {
  const safeStage = safeId(stageId);
  let deleted = 0;
  try {
    const refs: ReturnType<typeof doc>[] = [];
    if (scope === 'jury' || scope === 'both') {
      const jSnap = await getDocs(collection(db, 'stages', safeStage, 'juryVotes'));
      const sSnap = await getDocs(collection(db, 'stages', safeStage, 'juryStatuses'));
      jSnap.docs.forEach((d) => refs.push(d.ref));
      sSnap.docs.forEach((d) => refs.push(d.ref));
    }
    if (scope === 'tele' || scope === 'both') {
      const tSnap = await getDocs(collection(db, 'stages', safeStage, 'teleVotes'));
      tSnap.docs.forEach((d) => refs.push(d.ref));
    }
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
      deleted += Math.min(400, refs.length - i);
    }
    return deleted;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `stages/${safeStage}`);
  }
}

export function subscribeToStageVotes(
  stage: Pick<ContestStage, 'id' | 'resultsPublic'>,
  opts: { isStaff: boolean; isAdmin: boolean },
  callbacks: {
    onJuryVotes: (rows: FirestoreJuryVote[]) => void;
    onTeleVotes: (rows: FirestoreTeleVote[]) => void;
    onJuryStatuses: (map: Record<string, FirestoreJuryStatus>) => void;
  }
): () => void {
  const safeStage = safeId(stage.id);
  const unsubs: Array<() => void> = [];

  if (opts.isStaff || stage.resultsPublic) {
    const jq = opts.isStaff
      ? query(collection(db, 'stages', safeStage, 'juryVotes'), limit(100))
      : query(
          collection(db, 'stages', safeStage, 'juryVotes'),
          where('locked', '==', true),
          limit(100)
        );
    unsubs.push(
      onSnapshot(
        jq,
        (snap) => callbacks.onJuryVotes(snap.docs.map((d) => d.data() as FirestoreJuryVote)),
        (err) => console.error('Stage juryVotes listener error:', err)
      )
    );
  } else {
    callbacks.onJuryVotes([]);
  }

  if (opts.isAdmin || stage.resultsPublic) {
    const tq = opts.isAdmin
      ? query(collection(db, 'stages', safeStage, 'teleVotes'), limit(200))
      : query(
          collection(db, 'stages', safeStage, 'teleVotes'),
          where('submittedAt', '>', new Date(0)),
          orderBy('submittedAt', 'desc'),
          limit(200)
        );
    unsubs.push(
      onSnapshot(
        tq,
        (snap) =>
          callbacks.onTeleVotes(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<FirestoreTeleVote, 'id'>),
            }))
          ),
        (err) => console.error('Stage teleVotes listener error:', err)
      )
    );
  } else {
    callbacks.onTeleVotes([]);
  }

  const sq = query(
    collection(db, 'stages', safeStage, 'juryStatuses'),
    where('submitted', 'in', [true, false]),
    limit(150)
  );
  unsubs.push(
    onSnapshot(
      sq,
      (snap) => {
        const map: Record<string, FirestoreJuryStatus> = {};
        snap.docs.forEach((d) => {
          const data = d.data() as FirestoreJuryStatus;
          map[data.countryId || d.id] = { ...data, countryId: data.countryId || d.id };
        });
        callbacks.onJuryStatuses(map);
      },
      (err) => console.error('Stage juryStatuses listener error:', err)
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

