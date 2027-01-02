import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  ExternalLink,
  Globe,
  ListOrdered,
  Pencil,
  Plus,
  Search,
  Shuffle,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { applyCountryFlagGlow, getFreshnessBadge } from '../../lib/contestAwards';
import { normalizeIsoAlpha2 } from '../../lib/countryIsoMap';
import {
  createManualArchive,
  removeCountry,
  repairAllArchivesAndCountries,
  saveCountry,
  saveCountryHistory,
  saveRunningOrdersBatch,
  updateArchiveDetails,
  updateArchiveStandingRow,
} from '../../lib/firestoreService';
import { computeFirestoreLeaderboard } from '../../lib/firestoreTypes';
import { compareSeasons } from '../../lib/seasonOrder';
import { COUNTRY_LOOKUP, resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { CountryDetailData, CountryDetailPage } from './CountryDetailPage';
import { ConfirmActionModal } from './ConfirmActionModal';
import { EntryReviewsPanel } from './EntryReviewsPanel';
import { ReactionWall } from './ReactionWall';

interface CountryHistoriesViewProps {
  initialCountryCode?: string | null;
  initialViewTab?: 'participants' | 'order' | 'history';
  onClearInitialCountry?: () => void;
  onBack?: () => void;
  onOpenArchive: (archiveId: string) => void;
  onOpenProfile?: (uid: string) => void;
  onSignIn?: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface CountryEntryHistory {
  archiveId: string;
  archiveTitle: string;
  year: string;
  standingIndex: number;
  rank: number;
  artist: string;
  songTitle: string;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
}

type AggregatedCountry = CountryDetailData;

interface CurrentCountryDraft {
  existingId?: string;
  code: string;
  nameUk: string;
  nameEn: string;
  artist: string;
  songTitle: string;
  songUrl: string;
  duration: string;
  runningOrder: number;
  performanceInfoUk: string;
  curatorUid: string;
}

interface ParticipationDraft {
  mode: 'edit' | 'add';
  archiveId: string;
  newSeasonTitle: string;
  newSeasonYear: string;
  standingIndex: number;
  countryId: string;
  code: string;
  nameUk: string;
  nameEn: string;
  artist: string;
  songTitle: string;
  rank: number;
  juryPoints: number;
  telePoints: number;
  totalPoints: number;
}

type SortKey = 'name' | 'points' | 'wins' | 'podiums' | 'top5' | 'top10' | 'avgRank' | 'avgPoints' | 'appearances';
type FilterMode = 'all' | 'current' | 'winners' | 'profiled';

export function CountryHistoriesView({
  initialCountryCode,
  initialViewTab = 'participants',
  onClearInitialCountry,
  onBack,
  onOpenArchive,
  onOpenProfile,
  onSignIn,
  notify,
}: CountryHistoriesViewProps) {
  const {
    isAdmin,
    config,
    countries,
    archives,
    countryHistories,
    juryVotes,
    juryStatuses,
    teleVotes,
    directoryUsers,
  } = useFirebase();

  const [viewTab, setViewTab] = useState<'participants' | 'order' | 'history'>(initialViewTab);

  useEffect(() => {
    setViewTab(initialViewTab);
  }, [initialViewTab]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('points');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [selectedCountryKey, setSelectedCountryKey] = useState<string | null>(null);
  const [orderBusy, setOrderBusy] = useState(false);
  const [confirmRepairOpen, setConfirmRepairOpen] = useState(false);

  useEffect(() => {
    applyCountryFlagGlow(selectedCountryKey);
    return () => {
      applyCountryFlagGlow(null);
    };
  }, [selectedCountryKey]);
  const [editing, setEditing] = useState<{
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
  } | null>(null);
  const [editingCurrentCountry, setEditingCurrentCountry] = useState<CurrentCountryDraft | null>(null);
  const [confirmDeleteCountryId, setConfirmDeleteCountryId] = useState<string | null>(null);
  const [participationModal, setParticipationModal] = useState<ParticipationDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [repairing, setRepairing] = useState(false);

  const liveStanding = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const curatorsMap = useMemo(() => {
    const map = new Map<string, string>();
    directoryUsers.forEach((u) => map.set(u.uid, u.displayName));
    return map;
  }, [directoryUsers]);

  const curatorsList = useMemo(
    () => directoryUsers.filter((u) => u.active && ['curator', 'jury', 'admin'].includes(u.role)),
    [directoryUsers]
  );

  const submittedJuryIds = useMemo(() => {
    const s = new Set(juryVotes.map((v) => v.fromCountryId));
    Object.values(juryStatuses).forEach((st) => {
      if (st.submitted) s.add(st.countryId);
    });
    return s;
  }, [juryVotes, juryStatuses]);

  const orderedCountries = useMemo(
    () => [...countries].sort((a, b) => a.runningOrder - b.runningOrder),
    [countries]
  );

  const handleMoveOrder = async (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= orderedCountries.length) return;
    const swapped = [...orderedCountries];
    [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
    const updates = swapped.map((c, i) => ({ id: c.id, runningOrder: i + 1 }));
    setOrderBusy(true);
    try {
      await saveRunningOrdersBatch(updates);
      notify('success', 'Порядок оновлено', 'Позиції країн збережено.');
    } catch (err) {
      notify('error', 'Помилка', err instanceof Error ? err.message : 'Не вдалося оновити порядок.');
    } finally {
      setOrderBusy(false);
    }
  };

  const handleRandomDraw = async () => {
    if (orderedCountries.length < 2) return;
    const pool = [...orderedCountries];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const updates = pool.map((c, i) => ({ id: c.id, runningOrder: i + 1 }));
    setOrderBusy(true);
    try {
      await saveRunningOrdersBatch(updates);
      notify('success', 'Жеребкування завершено', 'Новий випадковий порядок виступів збережено для всіх!');
    } catch (err) {
      notify('error', 'Помилка жеребкування', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setOrderBusy(false);
    }
  };

  const filteredCurrentCountries = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameUk.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q) ||
        c.songTitle.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countries, search]);

  const aggregated = useMemo<AggregatedCountry[]>(() => {
    const map = new Map<string, AggregatedCountry>();

    const ensure = (codeRaw: string, countryId: string, nameUk: string, nameEn: string) => {
      const resolved = resolveCountryEntry({ code: codeRaw, nameUk, nameEn });
      const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(codeRaw);
      const key = code !== 'XX' ? code : (countryId || nameUk || 'XX').toUpperCase();
      let item = map.get(key);
      if (!item) {
        item = {
          key,
          countryId: countryId || code.toLowerCase(),
          code,
          nameUk: resolved.code !== 'XX' ? resolved.uk : (nameUk || code),
          nameEn: resolved.code !== 'XX' ? resolved.en : (nameEn || nameUk || code),
          debutYear: '',
          broadcaster: '',
          profileNotes: '',
          milestones: '',
          bestResultNote: '',
          isCurrent: false,
          appearances: 0,
          wins: 0,
          podiums: 0,
          top5: 0,
          top10: 0,
          bestRank: null,
          avgRank: null,
          avgPoints: null,
          totalPoints: 0,
          entries: [],
          semifinalEntries: [],
        };
        map.set(key, item);
      } else if (resolved.code !== 'XX') {
        item.code = resolved.code;
        item.nameUk = resolved.uk;
        item.nameEn = resolved.en;
      }
      return item;
    };

    // 1. Seed current active countries
    for (const c of countries) {
      const item = ensure(c.code, c.id, c.nameUk, c.nameEn);
      const row = liveStanding.leaderboard.find((r) => r.country.id === c.id);
      item.isCurrent = true;
      item.currentCountryDocId = c.id;
      item.currentArtist = c.artist;
      item.currentSong = c.songTitle;
      item.currentPoints = config.resultsPublic ? row?.totalPoints ?? 0 : undefined;
      item.currentRank = config.resultsPublic ? row?.rank : undefined;
    }

    // 2. Fold every archived edition's real results
    for (const arch of archives) {
      for (let standingIndex = 0; standingIndex < arch.standings.length; standingIndex++) {
        const s = arch.standings[standingIndex];
        const item = ensure(s.code, s.countryId, s.nameUk, s.nameEn);
        item.appearances += 1;
        item.totalPoints += s.totalPoints;
        if (s.rank === 1) item.wins += 1;
        if (s.rank >= 1 && s.rank <= 3) item.podiums += 1;
        if (s.rank >= 1 && s.rank <= 5) item.top5 += 1;
        if (s.rank >= 1 && s.rank <= 10) item.top10 += 1;
        if (s.rank > 0 && (item.bestRank === null || s.rank < item.bestRank)) item.bestRank = s.rank;
        item.entries.push({
          archiveId: arch.id,
          archiveTitle: arch.title,
          year: arch.contestYear,
          standingIndex,
          rank: s.rank,
          artist: s.artist,
          songTitle: s.songTitle,
          juryPoints: s.juryPoints,
          telePoints: s.telePoints,
          totalPoints: s.totalPoints,
        });
      }

      if (arch.semifinals && arch.semifinals.length > 0) {
        for (const sf of arch.semifinals) {
          for (const e of sf.entries) {
            const item = ensure(e.code, e.countryId, e.nameUk, e.nameEn);
            item.semifinalEntries = item.semifinalEntries || [];
            item.semifinalEntries.push({
              archiveId: arch.id,
              archiveTitle: arch.title,
              year: arch.contestYear,
              stageTitle: sf.title,
              rank: e.rank,
              artist: e.artist,
              songTitle: e.songTitle,
              juryPoints: e.juryPoints,
              telePoints: e.telePoints,
              totalPoints: e.totalPoints,
              qualified: e.qualified,
            });
          }
        }
      }
    }

    // 3. Overlay persistent Firestore countryHistories profiles
    for (const prof of countryHistories) {
      const item = ensure(prof.code, prof.countryId, prof.nameUk, prof.nameEn);
      item.countryId = prof.countryId;
      item.nameUk = prof.nameUk || item.nameUk;
      item.nameEn = prof.nameEn || item.nameEn;
      item.debutYear = prof.debutYear;
      item.broadcaster = prof.broadcaster;
      item.profileNotes = prof.profileNotes;
      item.milestones = prof.milestones;
      item.bestResultNote = prof.bestResultNote;
    }

    // Sort internal entries from 1st to 9th (matching «Конкурси» order)
    const archiveById = new Map(archives.map((a) => [a.id, a]));
    for (const item of map.values()) {
      item.entries.sort((a, b) => {
        const archA = archiveById.get(a.archiveId);
        const archB = archiveById.get(b.archiveId);
        return compareSeasons(
          {
            sortOrder: archA?.sortOrder,
            title: a.archiveTitle,
            year: a.year,
            archivedAt: archA?.archivedAt,
          },
          {
            sortOrder: archB?.sortOrder,
            title: b.archiveTitle,
            year: b.year,
            archivedAt: archB?.archivedAt,
          }
        );
      });
      if (item.semifinalEntries && item.semifinalEntries.length > 0) {
        item.semifinalEntries.sort((a, b) => {
          const archA = archiveById.get(a.archiveId);
          const archB = archiveById.get(b.archiveId);
          return compareSeasons(
            {
              sortOrder: archA?.sortOrder,
              title: a.archiveTitle,
              year: a.year,
              archivedAt: archA?.archivedAt,
            },
            {
              sortOrder: archB?.sortOrder,
              title: b.archiveTitle,
              year: b.year,
              archivedAt: archB?.archivedAt,
            }
          );
        });
      }
      const validRanks = item.entries.map((e) => e.rank).filter((r) => r > 0);
      item.avgRank =
        validRanks.length > 0
          ? validRanks.reduce((sum, r) => sum + r, 0) / validRanks.length
          : null;
      item.avgPoints =
        item.entries.length > 0
          ? item.totalPoints / item.entries.length
          : null;
    }

    return Array.from(map.values());
  }, [countries, archives, countryHistories, liveStanding.leaderboard, config.resultsPublic]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = aggregated.filter((c) => {
      if (filterMode === 'current' && !c.isCurrent) return false;
      if (filterMode === 'winners' && c.wins === 0) return false;
      if (filterMode === 'profiled' && !c.profileNotes && !c.milestones && !c.debutYear) {
        return false;
      }
      if (!q) return true;
      return (
        c.nameUk.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.broadcaster.toLowerCase().includes(q) ||
        (c.currentArtist || '').toLowerCase().includes(q) ||
        c.entries.some(
          (e) =>
            e.artist.toLowerCase().includes(q) ||
            e.songTitle.toLowerCase().includes(q) ||
            e.year.includes(q)
        )
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'wins') {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.totalPoints - a.totalPoints;
      }
      if (sortBy === 'podiums') {
        if (b.podiums !== a.podiums) return b.podiums - a.podiums;
        return b.totalPoints - a.totalPoints;
      }
      if (sortBy === 'top5') {
        if (b.top5 !== a.top5) return b.top5 - a.top5;
        return b.totalPoints - a.totalPoints;
      }
      if (sortBy === 'top10') {
        if (b.top10 !== a.top10) return b.top10 - a.top10;
        return b.totalPoints - a.totalPoints;
      }
      if (sortBy === 'avgRank') {
        const aAvg = a.avgRank ?? Number.POSITIVE_INFINITY;
        const bAvg = b.avgRank ?? Number.POSITIVE_INFINITY;
        if (aAvg !== bAvg) return aAvg - bAvg;
        return b.appearances - a.appearances;
      }
      if (sortBy === 'avgPoints') {
        const aAvg = a.avgPoints ?? -1;
        const bAvg = b.avgPoints ?? -1;
        if (bAvg !== aAvg) return bAvg - aAvg;
        return b.totalPoints - a.totalPoints;
      }
      if (sortBy === 'appearances') {
        if (b.appearances !== a.appearances) return b.appearances - a.appearances;
        return a.nameUk.localeCompare(b.nameUk, 'uk');
      }
      if (sortBy === 'points') {
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        return a.nameUk.localeCompare(b.nameUk, 'uk');
      }
      return a.nameUk.localeCompare(b.nameUk, 'uk');
    });
  }, [aggregated, search, filterMode, sortBy]);

  const selectedCountry = useMemo(
    () => (selectedCountryKey ? aggregated.find((c) => c.key === selectedCountryKey) || null : null),
    [selectedCountryKey, aggregated]
  );

  useEffect(() => {
    if (!initialCountryCode || aggregated.length === 0) return;
    const norm = initialCountryCode.trim().toUpperCase();
    const match = aggregated.find(
      (c) => c.key.toUpperCase() === norm || c.code.toUpperCase() === norm
    );
    if (match) {
      setSelectedCountryKey(match.key);
      onClearInitialCountry?.();
    }
  }, [initialCountryCode, aggregated, onClearInitialCountry]);

  const openCountryPage = (key: string) => {
    setSelectedCountryKey(key);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditCurrentByCode = (code: string) => {
    const target = normalizeIsoAlpha2(code);
    const found = countries.find((c) => normalizeIsoAlpha2(c.code) === target);
    if (!found) return;
    setEditingCurrentCountry({
      existingId: found.id,
      code: found.code,
      nameUk: found.nameUk,
      nameEn: found.nameEn,
      artist: found.artist,
      songTitle: found.songTitle,
      songUrl: found.songUrl || '',
      duration: found.duration || '03:00',
      runningOrder: found.runningOrder,
      performanceInfoUk: found.performanceInfoUk || '',
      curatorUid: found.curatorUid || '',
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.code.trim() || !editing.nameUk.trim()) {
      notify('validation', 'Перевірте поля', 'Вкажіть код та назву країни.');
      return;
    }
    setSaving(true);
    try {
      await saveCountryHistory(editing);
      notify('success', 'Профіль збережено', `Історію країни «${editing.nameUk}» оновлено.`);
      setEditing(null);
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCurrentCountry = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCurrentCountry) return;
    const cleanCode = editingCurrentCountry.code.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
    if (cleanCode.length < 2 || !editingCurrentCountry.nameUk.trim() || !editingCurrentCountry.artist.trim() || !editingCurrentCountry.songTitle.trim()) {
      notify('validation', 'Перевірте поля', 'Вкажіть код (2–4 літери), країну, артиста та назву пісні.');
      return;
    }
    setSaving(true);
    try {
      const existing = editingCurrentCountry.existingId
        ? countries.find((c) => c.id === editingCurrentCountry.existingId)
        : undefined;
      await saveCountry({
        existingId: editingCurrentCountry.existingId,
        id: editingCurrentCountry.existingId || cleanCode.toLowerCase(),
        code: cleanCode,
        nameUk: editingCurrentCountry.nameUk.trim(),
        nameEn: editingCurrentCountry.nameEn.trim() || editingCurrentCountry.nameUk.trim(),
        artist: editingCurrentCountry.artist.trim(),
        nickname: editingCurrentCountry.artist.trim().slice(0, 50),
        songTitle: editingCurrentCountry.songTitle.trim(),
        songUrl: editingCurrentCountry.songUrl.trim(),
        duration: editingCurrentCountry.duration.trim() || '03:00',
        runningOrder: editingCurrentCountry.runningOrder,
        performanceInfoUk: editingCurrentCountry.performanceInfoUk.trim(),
        performanceInfo: existing?.performanceInfo || editingCurrentCountry.performanceInfoUk.trim(),
        curatorUid: editingCurrentCountry.curatorUid,
        active: existing ? existing.active : true,
      });
      notify(
        'success',
        editingCurrentCountry.existingId ? 'Учасника оновлено' : 'Учасника додано',
        `${editingCurrentCountry.nameUk} — ${editingCurrentCountry.artist} («${editingCurrentCountry.songTitle}»).`
      );
      setEditingCurrentCountry(null);
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveParticipation = async (e: FormEvent) => {
    e.preventDefault();
    if (!participationModal) return;
    if (!participationModal.artist.trim() || !participationModal.songTitle.trim()) {
      notify('validation', 'Перевірте поля', 'Вкажіть артиста та назву пісні.');
      return;
    }
    setSaving(true);
    try {
      const rowPayload = {
        rank: Math.max(1, Math.min(200, Math.round(participationModal.rank) || 1)),
        countryId: participationModal.countryId || participationModal.code.toLowerCase(),
        code: participationModal.code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'XX',
        nameUk: participationModal.nameUk.trim() || 'Учасник',
        nameEn: participationModal.nameEn.trim() || participationModal.nameUk.trim() || 'Entry',
        artist: participationModal.artist.trim(),
        songTitle: participationModal.songTitle.trim(),
        juryPoints: Math.max(0, Math.round(participationModal.juryPoints) || 0),
        telePoints: Math.max(0, Math.round(participationModal.telePoints) || 0),
        totalPoints: Math.max(0, Math.round(participationModal.totalPoints) || 0),
      };

      if (participationModal.mode === 'edit') {
        const arch = archives.find((a) => a.id === participationModal.archiveId);
        if (!arch) throw new Error('Архівний сезон не знайдено.');
        await updateArchiveStandingRow(arch, participationModal.standingIndex, rowPayload);
        notify(
          'success',
          'Участь оновлено',
          `${rowPayload.nameUk} (${arch.title}): ${rowPayload.artist} — #${rowPayload.rank}, ${rowPayload.totalPoints} б.`
        );
      } else if (participationModal.archiveId === '__new__') {
        const title = participationModal.newSeasonTitle.trim() || 'Архівний сезон';
        await createManualArchive({
          title,
          contestName: title,
          contestYear: participationModal.newSeasonYear.trim(),
          hostCity: config.hostCity,
          hostCountry: config.hostCountry,
          standings: [rowPayload],
          juryBallotsCount: 0,
          teleBallotsCount: 0,
          public: true,
        });
        notify('success', 'Участь додано', `Створено сезон «${title}» з виступом ${rowPayload.nameUk}.`);
      } else {
        const arch = archives.find((a) => a.id === participationModal.archiveId);
        if (!arch) throw new Error('Оберіть архівний сезон.');
        const nextStandings = [...arch.standings, rowPayload].sort((a, b) => {
          if (a.rank !== b.rank) return a.rank - b.rank;
          return b.totalPoints - a.totalPoints;
        });
        await updateArchiveDetails(arch.id, {
          title: arch.title,
          contestName: arch.contestName,
          contestYear: arch.contestYear,
          hostCity: arch.hostCity,
          hostCountry: arch.hostCountry,
          standings: nextStandings,
          juryBallotsCount: arch.juryBallotsCount,
          teleBallotsCount: arch.teleBallotsCount,
          public: arch.public,
        });
        notify(
          'success',
          'Участь додано',
          `${rowPayload.nameUk} (${rowPayload.artist}) додано в сезон «${arch.title}».`
        );
      }
      setParticipationModal(null);
    } catch (err) {
      notify('error', 'Помилка збереження', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteParticipation = async (countryName: string, entry: CountryEntryHistory) => {
    const arch = archives.find((a) => a.id === entry.archiveId);
    if (!arch) return;
    try {
      const nextStandings = arch.standings.filter((_, idx) => idx !== entry.standingIndex);
      await updateArchiveDetails(arch.id, {
        title: arch.title,
        contestName: arch.contestName,
        contestYear: arch.contestYear,
        hostCity: arch.hostCity,
        hostCountry: arch.hostCountry,
        standings: nextStandings,
        juryBallotsCount: arch.juryBallotsCount,
        teleBallotsCount: arch.teleBallotsCount,
        public: arch.public,
      });
      notify('success', 'Участь видалено', `${countryName} прибрано з сезону «${arch.title}».`);
    } catch (err) {
      notify('error', 'Помилка видалення', err instanceof Error ? err.message : 'Спробуйте ще раз.');
    }
  };

  return (
    <div className="space-y-8 pb-16">
      {selectedCountry ? (
        <CountryDetailPage
          country={selectedCountry}
          contestYear={config.contestYear}
          isAdmin={isAdmin}
          onBack={() => {
            setSelectedCountryKey(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenArchive={onOpenArchive}
          onEditProfile={() =>
            setEditing({
              countryId: selectedCountry.countryId,
              code: selectedCountry.code,
              nameUk: selectedCountry.nameUk,
              nameEn: selectedCountry.nameEn,
              debutYear: selectedCountry.debutYear,
              broadcaster: selectedCountry.broadcaster,
              profileNotes: selectedCountry.profileNotes,
              milestones: selectedCountry.milestones,
              bestResultNote: selectedCountry.bestResultNote,
              public: true,
            })
          }
          onEditCurrentCountry={() => openEditCurrentByCode(selectedCountry.code)}
          onAddParticipation={() =>
            setParticipationModal({
              mode: 'add',
              archiveId: archives[0]?.id || '__new__',
              newSeasonTitle: config.contestName,
              newSeasonYear: '',
              standingIndex: -1,
              countryId: selectedCountry.countryId,
              code: selectedCountry.code,
              nameUk: selectedCountry.nameUk,
              nameEn: selectedCountry.nameEn,
              artist: '',
              songTitle: '',
              rank: 1,
              juryPoints: 0,
              telePoints: 0,
              totalPoints: 0,
            })
          }
          onEditParticipation={(e) =>
            setParticipationModal({
              mode: 'edit',
              archiveId: e.archiveId,
              newSeasonTitle: e.archiveTitle,
              newSeasonYear: e.year,
              standingIndex: e.standingIndex,
              countryId: selectedCountry.countryId,
              code: selectedCountry.code,
              nameUk: selectedCountry.nameUk,
              nameEn: selectedCountry.nameEn,
              artist: e.artist,
              songTitle: e.songTitle,
              rank: e.rank,
              juryPoints: e.juryPoints,
              telePoints: e.telePoints,
              totalPoints: e.totalPoints,
            })
          }
          onDeleteParticipation={(entry) => handleDeleteParticipation(selectedCountry.nameUk, entry)}
          onSignIn={onSignIn}
          notify={notify}
        />
      ) : (
        <>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div className="flex items-start gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-btn-secondary w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer mt-1"
              aria-label="На головну"
              title="На головну"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--accent)]" />
            </button>
          )}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[var(--accent)] flex items-center gap-2">
              <Globe className="w-3.5 h-3.5" />
              <span>Окрема вкладка учасників та історії</span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[var(--ink)]">
              {viewTab === 'participants'
                ? 'Країни-учасниці'
                : viewTab === 'order'
                  ? 'Порядок виступів'
                  : 'Історія країн'}
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] max-w-2xl">
              {viewTab === 'participants'
                ? `Учасники сезону ${config.contestName} (${config.contestYear}), пісні, закріплені куратори та статус голосування.`
                : viewTab === 'order'
                  ? 'Стартова сітка фіналу, тривалість треків, посилання на пісні та нотатки постановки.'
                  : 'Усі виступи, результати, перемоги, подіуми, дебюти та профілі кожної країни-учасниці — напряму пов’язані з архівом конкурсу.'}
            </p>
          </div>
        </div>

        {isAdmin && viewTab === 'order' && orderedCountries.length >= 2 && (
          <button
            type="button"
            disabled={orderBusy}
            onClick={handleRandomDraw}
            className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Shuffle className="w-4 h-4" />
            <span>{orderBusy ? 'Збереження...' : 'Жеребкування (випадковий порядок)'}</span>
          </button>
        )}

        {isAdmin && viewTab === 'participants' && (
          <button
            type="button"
            onClick={() =>
              setEditingCurrentCountry({
                code: '',
                nameUk: '',
                nameEn: '',
                artist: '',
                songTitle: '',
                songUrl: '',
                duration: '03:00',
                runningOrder: countries.reduce((m, c) => Math.max(m, c.runningOrder), 0) + 1,
                performanceInfoUk: '',
                curatorUid: '',
              })
            }
            className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Додати країну й артиста</span>
          </button>
        )}

        {isAdmin && viewTab === 'history' && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={repairing}
              onClick={() => setConfirmRepairOpen(true)}
              className="min-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
            >
              <Wrench className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>{repairing ? 'Виправлення...' : 'Виправити країни в архіві'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setEditing({
                  countryId: '',
                  code: '',
                  nameUk: '',
                  nameEn: '',
                  debutYear: '',
                  broadcaster: '',
                  profileNotes: '',
                  milestones: '',
                  bestResultNote: '',
                  public: true,
                })
              }
              className="min-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Додати профіль країни</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-tab switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewTab('participants')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer transition-all ${
              viewTab === 'participants' ? 'min-btn-primary' : 'min-btn-secondary'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Учасники сезону ({countries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('order')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer transition-all whitespace-nowrap ${
              viewTab === 'order' ? 'min-btn-primary' : 'min-btn-secondary'
            }`}
          >
            <ListOrdered className="w-3.5 h-3.5" />
            <span>Порядок виступів ({orderedCountries.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewTab('history')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer transition-all whitespace-nowrap ${
              viewTab === 'history' ? 'min-btn-primary' : 'min-btn-secondary'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Історія та минулі сезони ({aggregated.length})</span>
          </button>
        </div>

        {viewTab === 'participants' && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук країни або артиста..."
              className="min-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>
        )}
      </div>

      {viewTab === 'participants' ? (
        <div className="min-card overflow-hidden">
          {filteredCurrentCountries.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--ink-muted)]">
              {countries.length === 0
                ? 'Список країн поки порожній. Підключіть Telegram або додайте країни у панелі адміністратора.'
                : 'За вашим запитом нічого не знайдено.'}
            </div>
          ) : (
            <div className="overflow-x-auto min-scroll">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-xs font-medium text-[var(--ink-muted)]">
                    <th className="py-3 px-4 w-12">№</th>
                    <th className="py-3 px-4">Країна</th>
                    <th className="py-3 px-4">Артист · Пісня</th>
                    <th className="py-3 px-4 hidden lg:table-cell">Реакції</th>
                    <th className="py-3 px-4 hidden md:table-cell">Куратор</th>
                    <th className="py-3 px-4 text-right">Журі</th>
                    {config.resultsPublic && <th className="py-3 px-4 text-right">Бали</th>}
                    <th className="py-3 px-4 text-right">Дії</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredCurrentCountries.map((c) => {
                    const row = liveStanding.leaderboard.find((r) => r.country.id === c.id);
                    const curatorName = c.curatorUid ? curatorsMap.get(c.curatorUid) : undefined;
                    const voted = submittedJuryIds.has(c.id);
                    const freshness = getFreshnessBadge(undefined, c.updatedAt);
                    return (
                      <tr key={c.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                        <td className="py-3 px-4 font-tabular text-xs text-[var(--ink-muted)]">
                          {String(c.runningOrder).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 font-semibold text-[var(--ink)]">
                            <CountryFlag code={c.code} size="sm" />
                            <span>{c.nameUk}</span>
                            <span className="text-xs font-normal text-[var(--ink-muted)] font-tabular">
                              {c.code}
                            </span>
                            {freshness && (
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                                  freshness === 'new'
                                    ? 'bg-[var(--ok)]/15 text-[var(--ok)]'
                                    : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                                }`}
                              >
                                {freshness === 'new' ? 'Нове' : 'Оновлено'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[var(--ink-secondary)]">
                          <span className="font-semibold text-[var(--ink)]">{c.artist}</span>
                          <span className="text-[var(--ink-muted)]"> · </span>
                          <span>«{c.songTitle}»</span>
                          {c.songUrl && /^https:\/\//i.test(c.songUrl) && (
                            <a
                              href={c.songUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 ml-2 text-[11px] font-semibold text-[var(--accent)] hover:underline"
                              title="Слухати заявку"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>Слухати</span>
                            </a>
                          )}
                        </td>
                        <td className="py-3 px-4 hidden lg:table-cell">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ReactionWall
                              entryKey={`cur_${c.id}`}
                              compact
                              onSignIn={onSignIn}
                              notify={notify}
                            />
                            <EntryReviewsPanel
                              entryKey={`cur_${c.id}`}
                              title={`${c.artist} — «${c.songTitle}»`}
                              subtitle={c.nameUk}
                              compact
                              onSignIn={onSignIn}
                              notify={notify}
                            />
                          </div>
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell text-xs text-[var(--ink-muted)]">
                          {curatorName && c.curatorUid && onOpenProfile ? (
                            <button
                              type="button"
                              onClick={() => onOpenProfile(c.curatorUid)}
                              className="hover:text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              {curatorName}
                            </button>
                          ) : (
                            curatorName || '—'
                          )}
                        </td>
                        <td className="py-3 px-4 text-right text-xs">
                          <span
                            className={
                              voted
                                ? 'text-[var(--ok)] font-semibold'
                                : 'text-[var(--ink-muted)]'
                            }
                          >
                            {voted ? 'Подано' : 'Очікується'}
                          </span>
                        </td>
                        {config.resultsPublic && (
                          <td className="py-3 px-4 text-right font-tabular font-bold text-[var(--ink)]">
                            {row?.totalPoints ?? 0}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditCurrentByCode(c.code)}
                                  className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer"
                                  title="Змінити країну, артиста або пісню"
                                  aria-label={`Редагувати ${c.nameUk}`}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {confirmDeleteCountryId === c.id ? (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await removeCountry(c.id);
                                        setConfirmDeleteCountryId(null);
                                        notify('success', 'Видалено', `Країну «${c.nameUk}» видалено з сезону.`);
                                      } catch (err) {
                                        notify(
                                          'error',
                                          'Помилка',
                                          err instanceof Error ? err.message : 'Не вдалося видалити країну.'
                                        );
                                      }
                                    }}
                                    className="px-2 py-1 rounded-lg bg-[var(--danger)] text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Так
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteCountryId(c.id)}
                                    className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--surface-muted)] cursor-pointer"
                                    title="Видалити учасника"
                                    aria-label={`Видалити ${c.nameUk}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openCountryPage(normalizeIsoAlpha2(c.code))}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              <span>Історія</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : viewTab === 'order' ? (
        <div className="space-y-3">
          {orderedCountries.length === 0 ? (
            <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
              Поки що немає учасників для формування порядку виступів.
            </div>
          ) : (
            <div className="space-y-2.5">
              {orderedCountries.map((c, idx) => {
                const freshness = getFreshnessBadge(undefined, c.updatedAt);
                const voted = submittedJuryIds.has(c.id);
                return (
                  <div
                    key={c.id}
                    onMouseEnter={() => applyCountryFlagGlow(c.code)}
                    onMouseLeave={() => applyCountryFlagGlow(selectedCountryKey)}
                    className="min-card sv-card-hover p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-display font-black text-base flex items-center justify-center shrink-0 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                      <CountryFlag code={c.code} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm sm:text-base font-extrabold text-[var(--ink)] truncate">
                            {c.nameUk}
                          </span>
                          <span className="text-xs font-mono text-[var(--ink-muted)]">{c.code}</span>
                          {freshness && (
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${
                                freshness === 'new'
                                  ? 'bg-[var(--ok)]/15 text-[var(--ok)]'
                                  : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                              }`}
                            >
                              {freshness === 'new' ? 'Нове' : 'Оновлено'}
                            </span>
                          )}
                          <span
                            className={`text-[11px] font-semibold ${
                              voted ? 'text-[var(--ok)]' : 'text-[var(--ink-muted)]'
                            }`}
                          >
                            · {voted ? 'Отримано' : 'Не отримано'}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--ink-secondary)] truncate">
                          <strong className="text-[var(--ink)]">{c.artist}</strong> — «{c.songTitle}»
                          {c.duration ? (
                            <span className="ml-2 font-tabular text-[var(--ink-muted)]">
                              ({c.duration})
                            </span>
                          ) : null}
                        </div>
                        {c.performanceInfoUk && (
                          <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 line-clamp-1">
                            {c.performanceInfoUk}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                      <EntryReviewsPanel
                        entryKey={`cur_${c.id}`}
                        title={`${c.artist} — «${c.songTitle}»`}
                        subtitle={c.nameUk}
                        compact
                        onSignIn={onSignIn}
                        notify={notify}
                      />
                      {c.songUrl && /^https:\/\//i.test(c.songUrl) && (
                        <a
                          href={c.songUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Слухати</span>
                        </a>
                      )}
                      {isAdmin && (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0 || orderBusy}
                            onClick={() => handleMoveOrder(idx, -1)}
                            className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] disabled:opacity-35 cursor-pointer"
                            title="Підняти вище"
                            aria-label={`Підняти ${c.nameUk}`}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === orderedCountries.length - 1 || orderBusy}
                            onClick={() => handleMoveOrder(idx, 1)}
                            className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] disabled:opacity-35 cursor-pointer"
                            title="Опустити нижче"
                            aria-label={`Опустити ${c.nameUk}`}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Filters & Search */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: `Усі (${aggregated.length})` },
                  { id: 'current', label: 'Поточний сезон' },
                  { id: 'winners', label: 'Переможці' },
                  { id: 'profiled', label: 'З історією' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`px-3.5 py-2 text-xs rounded-xl cursor-pointer ${
                    filterMode === f.id ? 'min-btn-primary' : 'min-btn-secondary'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="min-input px-3 py-2 text-xs"
              >
                <option value="points">Сортувати: за балами в архіві</option>
                <option value="wins">Сортувати: за перемогами</option>
                <option value="podiums">Сортувати: за подіумами (Топ-3)</option>
                <option value="top5">Сортувати: за Топ-5</option>
                <option value="top10">Сортувати: за Топ-10</option>
                <option value="avgRank">Сортувати: за середнім місцем</option>
                <option value="avgPoints">Сортувати: за середнім балом</option>
                <option value="appearances">Сортувати: за кількістю участей</option>
                <option value="name">Сортувати: за назвою (А–Я)</option>
              </select>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Пошук країни або артиста..."
                  className="min-input w-full pl-9 pr-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Country Grid */}
          {filtered.length === 0 ? (
            <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
              Країн за вибраними критеріями не знайдено.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((c, idx) => (
                <ScrollReveal key={c.key} delayMs={Math.min((idx % 4) * 45, 160)}>
                  <article className="min-card sv-glass-hover p-5 space-y-4 flex flex-col h-full">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => openCountryPage(c.key)}
                        className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
                      >
                        <CountryFlag code={c.code} size="md" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors truncate">
                              {c.nameUk}
                            </h2>
                            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
                              {c.code}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--ink-muted)] truncate">
                            {c.debutYear
                              ? `Дебют: ${c.debutYear}`
                              : c.isCurrent
                                ? 'Учасник поточного сезону'
                                : 'Учасник архіву'}
                            {c.broadcaster ? ` · ${c.broadcaster}` : ''}
                          </div>
                        </div>
                      </button>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              countryId: c.countryId,
                              code: c.code,
                              nameUk: c.nameUk,
                              nameEn: c.nameEn,
                              debutYear: c.debutYear,
                              broadcaster: c.broadcaster,
                              profileNotes: c.profileNotes,
                              milestones: c.milestones,
                              bestResultNote: c.bestResultNote,
                              public: true,
                            })
                          }
                          className="p-2 rounded-xl text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
                          title="Редагувати профіль країни"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Clean numeric stats strip: core + podium/top-5/top-10 + arithmetic means */}
                    <div className="space-y-2.5 pt-2.5 border-t border-[var(--border)]">
                      <div className="grid grid-cols-4 gap-2 text-center">
                        <div>
                          <div className="font-tabular text-lg font-extrabold text-[var(--ink)]">
                            {c.appearances}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)]">Участей</div>
                        </div>
                        <div>
                          <div className="font-tabular text-lg font-extrabold text-[var(--accent)]">
                            {c.wins}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)]">Перемог</div>
                        </div>
                        <div>
                          <div className="font-tabular text-lg font-extrabold text-[var(--ink)]">
                            {c.bestRank ?? '—'}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)]">Найкраще</div>
                        </div>
                        <div>
                          <div className="font-tabular text-lg font-extrabold text-[var(--ink)]">
                            {c.totalPoints}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)]">Балів</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-[var(--border)]/60 text-center">
                        <div>
                          <div className="font-tabular text-sm font-extrabold text-[var(--gold)]">
                            {c.podiums}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">Топ-3</div>
                        </div>
                        <div>
                          <div className="font-tabular text-sm font-extrabold text-[var(--ink)]">
                            {c.top5}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">Топ-5</div>
                        </div>
                        <div>
                          <div className="font-tabular text-sm font-extrabold text-[var(--ink)]">
                            {c.top10}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">Топ-10</div>
                        </div>
                        <div>
                          <div className="font-tabular text-sm font-extrabold text-[var(--accent)]">
                            {c.avgRank !== null ? c.avgRank.toFixed(1) : '—'}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">Сер. м.</div>
                        </div>
                        <div>
                          <div className="font-tabular text-sm font-extrabold text-[var(--ink)]">
                            {c.avgPoints !== null ? c.avgPoints.toFixed(1) : '—'}
                          </div>
                          <div className="text-[10px] text-[var(--ink-muted)]">Сер. б.</div>
                        </div>
                      </div>
                    </div>

                    {c.isCurrent && c.currentArtist && (
                      <div className="text-xs text-[var(--ink-secondary)] flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-muted)] px-3.5 py-2">
                        <span className="truncate">
                          <strong className="text-[var(--ink)]">{config.contestYear}:</strong>{' '}
                          {c.currentArtist} — «{c.currentSong}»
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {c.currentPoints !== undefined && (
                            <span className="font-tabular font-bold text-[var(--accent)]">
                              {c.currentPoints} б.
                            </span>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => openEditCurrentByCode(c.code)}
                              className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--accent)] cursor-pointer"
                              title="Змінити поточного артиста та пісню"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="pt-1 mt-auto">
                      <button
                        type="button"
                        onClick={() => openCountryPage(c.key)}
                        className="min-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs cursor-pointer"
                      >
                        <span>Участі та профіль ({c.entries.length})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                </ScrollReveal>
              ))}
            </div>
          )}
        </>
      )}
        </>
      )}

      {/* Admin Modal: Current Season Country & Artist Editor */}
      {editingCurrentCountry &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setEditingCurrentCountry(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSaveCurrentCountry}
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-lg p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-lg font-bold text-[var(--ink)] flex items-center gap-2">
                  {editingCurrentCountry.code && (
                    <CountryFlag code={editingCurrentCountry.code} size="sm" />
                  )}
                  <span>
                    {editingCurrentCountry.existingId
                      ? 'Редагувати країну та артиста'
                      : 'Додати країну й артиста'}
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => setEditingCurrentCountry(null)}
                  className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Код (ISO) *</span>
                  <input
                    required
                    maxLength={4}
                    value={editingCurrentCountry.code}
                    onChange={(e) => {
                      const clean = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
                      const match = COUNTRY_LOOKUP.find((c) => c.code === clean);
                      setEditingCurrentCountry({
                        ...editingCurrentCountry,
                        code: clean,
                        nameUk: match ? match.uk : editingCurrentCountry.nameUk,
                        nameEn: match ? match.en : editingCurrentCountry.nameEn,
                      });
                    }}
                    placeholder="UA"
                    className="min-input w-full px-3 py-2 text-sm uppercase font-mono"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[var(--ink-secondary)]">Назва країни *</span>
                  <input
                    required
                    maxLength={60}
                    value={editingCurrentCountry.nameUk}
                    onChange={(e) =>
                      setEditingCurrentCountry({
                        ...editingCurrentCountry,
                        nameUk: e.target.value,
                      })
                    }
                    placeholder="Україна"
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Артист *</span>
                  <input
                    required
                    maxLength={80}
                    value={editingCurrentCountry.artist}
                    onChange={(e) =>
                      setEditingCurrentCountry({ ...editingCurrentCountry, artist: e.target.value })
                    }
                    placeholder="Виконавець"
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Пісня *</span>
                  <input
                    required
                    maxLength={100}
                    value={editingCurrentCountry.songTitle}
                    onChange={(e) =>
                      setEditingCurrentCountry({
                        ...editingCurrentCountry,
                        songTitle: e.target.value,
                      })
                    }
                    placeholder="Назва пісні"
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Порядок виступу</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={editingCurrentCountry.runningOrder}
                    onChange={(e) =>
                      setEditingCurrentCountry({
                        ...editingCurrentCountry,
                        runningOrder: Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                      })
                    }
                    className="min-input w-full px-3 py-2 text-sm font-tabular"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[var(--ink-secondary)]">Куратор</span>
                  <select
                    value={editingCurrentCountry.curatorUid}
                    onChange={(e) =>
                      setEditingCurrentCountry({
                        ...editingCurrentCountry,
                        curatorUid: e.target.value,
                      })
                    }
                    className="min-input w-full px-3 py-2 text-sm"
                  >
                    <option value="">Без куратора</option>
                    {curatorsList.map((u) => (
                      <option key={u.uid} value={u.uid}>
                        {u.displayName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[var(--ink-secondary)]">
                    Посилання на пісню (https://...)
                  </span>
                  <input
                    type="url"
                    value={editingCurrentCountry.songUrl}
                    onChange={(e) =>
                      setEditingCurrentCountry({
                        ...editingCurrentCountry,
                        songUrl: e.target.value,
                      })
                    }
                    placeholder="https://youtube.com/watch?v=..."
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Тривалість</span>
                  <input
                    type="text"
                    maxLength={12}
                    value={editingCurrentCountry.duration}
                    onChange={(e) =>
                      setEditingCurrentCountry({
                        ...editingCurrentCountry,
                        duration: e.target.value,
                      })
                    }
                    placeholder="03:00"
                    className="min-input w-full px-3 py-2 text-sm font-tabular"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Опис номера / постановка
                </span>
                <input
                  type="text"
                  maxLength={360}
                  value={editingCurrentCountry.performanceInfoUk}
                  onChange={(e) =>
                    setEditingCurrentCountry({
                      ...editingCurrentCountry,
                      performanceInfoUk: e.target.value,
                    })
                  }
                  placeholder="Напр. Неонові проекції та живий бек-вокал"
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setEditingCurrentCountry(null)}
                  className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-btn-primary px-5 py-2 text-xs cursor-pointer"
                >
                  {saving ? 'Збереження...' : 'Зберегти'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Admin Modal: Edit / Add Archived Participation & Artist */}
      {participationModal &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-slate-950/55 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setParticipationModal(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSaveParticipation}
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-lg p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div className="flex items-center gap-2">
                  <CountryFlag code={participationModal.code} size="sm" />
                  <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                    {participationModal.mode === 'edit'
                      ? `Змінити участь: ${participationModal.nameUk}`
                      : `Додати участь: ${participationModal.nameUk}`}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setParticipationModal(null)}
                  className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                {participationModal.mode === 'add' ? (
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Сезон в архіві</span>
                    <select
                      value={participationModal.archiveId}
                      onChange={(e) =>
                        setParticipationModal({ ...participationModal, archiveId: e.target.value })
                      }
                      className="min-input w-full px-3 py-2 text-sm"
                    >
                      {[...archives]
                        .sort((a, b) =>
                          compareSeasons(
                            { sortOrder: a.sortOrder, title: a.title, year: a.contestYear, archivedAt: a.archivedAt },
                            { sortOrder: b.sortOrder, title: b.title, year: b.contestYear, archivedAt: b.archivedAt }
                          )
                        )
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.title}
                          </option>
                        ))}
                      <option value="__new__">+ Створити новий архівний сезон</option>
                    </select>
                  </label>
                ) : (
                  <div className="rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-[var(--ink-secondary)]">
                    Сезон: <strong className="text-[var(--ink)]">{participationModal.newSeasonTitle}</strong>
                  </div>
                )}

                {participationModal.mode === 'add' && participationModal.archiveId === '__new__' && (
                  <label className="block space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Назва нового сезону</span>
                    <input
                      required
                      value={participationModal.newSeasonTitle}
                      onChange={(e) =>
                        setParticipationModal({
                          ...participationModal,
                          newSeasonTitle: e.target.value,
                        })
                      }
                      className="min-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Артист *</span>
                    <input
                      required
                      maxLength={80}
                      value={participationModal.artist}
                      onChange={(e) =>
                        setParticipationModal({ ...participationModal, artist: e.target.value })
                      }
                      placeholder="Ім’я артиста"
                      className="min-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Пісня *</span>
                    <input
                      required
                      maxLength={100}
                      value={participationModal.songTitle}
                      onChange={(e) =>
                        setParticipationModal({ ...participationModal, songTitle: e.target.value })
                      }
                      placeholder="Назва пісні"
                      className="min-input w-full px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Місце</span>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={participationModal.rank}
                      onChange={(e) =>
                        setParticipationModal({
                          ...participationModal,
                          rank: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="min-input w-full px-3 py-2 text-sm font-tabular font-bold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Журі</span>
                    <input
                      type="number"
                      min={0}
                      value={participationModal.juryPoints}
                      onChange={(e) => {
                        const j = Math.max(0, Number(e.target.value) || 0);
                        setParticipationModal((prev) =>
                          prev ? { ...prev, juryPoints: j, totalPoints: j + prev.telePoints } : prev
                        );
                      }}
                      className="min-input w-full px-3 py-2 text-sm font-tabular"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Глядачі</span>
                    <input
                      type="number"
                      min={0}
                      value={participationModal.telePoints}
                      onChange={(e) => {
                        const t = Math.max(0, Number(e.target.value) || 0);
                        setParticipationModal((prev) =>
                          prev ? { ...prev, telePoints: t, totalPoints: prev.juryPoints + t } : prev
                        );
                      }}
                      className="min-input w-full px-3 py-2 text-sm font-tabular"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-semibold text-[var(--ink-secondary)]">Разом</span>
                    <input
                      type="number"
                      min={0}
                      value={participationModal.totalPoints}
                      onChange={(e) =>
                        setParticipationModal({
                          ...participationModal,
                          totalPoints: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="min-input w-full px-3 py-2 text-sm font-tabular font-bold"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setParticipationModal(null)}
                  className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-btn-primary px-5 py-2 text-xs cursor-pointer"
                >
                  {saving ? 'Збереження...' : 'Зберегти участь'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Admin Country Profile Modal */}
      {editing &&
        isAdmin &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setEditing(null)}
            role="dialog"
            aria-modal="true"
          >
            <form
              onSubmit={handleSave}
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-xl max-h-[90vh] overflow-y-auto min-scroll p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  Профіль та історія країни
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Код (ISO) *</span>
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={editing.code}
                    onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                    className="min-input w-full px-3 py-2 text-sm uppercase"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-[var(--ink-secondary)]">Назва (УКР) *</span>
                  <input
                    type="text"
                    required
                    value={editing.nameUk}
                    onChange={(e) => setEditing({ ...editing, nameUk: e.target.value })}
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Рік дебюту</span>
                  <input
                    type="text"
                    value={editing.debutYear}
                    onChange={(e) => setEditing({ ...editing, debutYear: e.target.value })}
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-[var(--ink-secondary)]">Мовник / делегація</span>
                  <input
                    type="text"
                    value={editing.broadcaster}
                    onChange={(e) => setEditing({ ...editing, broadcaster: e.target.value })}
                    className="min-input w-full px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Найкращий результат (примітка)
                </span>
                <input
                  type="text"
                  value={editing.bestResultNote}
                  onChange={(e) => setEditing({ ...editing, bestResultNote: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">Профіль країни</span>
                <textarea
                  rows={3}
                  value={editing.profileNotes}
                  onChange={(e) => setEditing({ ...editing, profileNotes: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-[var(--ink-secondary)]">Ключові віхи</span>
                <textarea
                  rows={3}
                  value={editing.milestones}
                  onChange={(e) => setEditing({ ...editing, milestones: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-btn-primary px-5 py-2 text-xs cursor-pointer"
                >
                  {saving ? 'Збереження...' : 'Зберегти'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}
      <ConfirmActionModal
        open={confirmRepairOpen}
        title="Ви точно хочете це зробити?"
        description="Система перевірить усі архівні сезони, поточних учасників і профілі країн та оновить коди й назви країн, де знайде розбіжності."
        confirmLabel="Так, виправити країни"
        busy={repairing}
        onCancel={() => setConfirmRepairOpen(false)}
        onConfirm={async () => {
          setRepairing(true);
          try {
            const res = await repairAllArchivesAndCountries({
              archives,
              countries,
              countryHistories,
            });
            const total = res.updatedArchives + res.updatedCountries + res.updatedHistories;
            notify(
              total > 0 ? 'success' : 'info',
              total > 0 ? 'Країни виправлено' : 'Усе вже в порядку',
              total > 0
                ? `Оновлено сезонів в архіві: ${res.updatedArchives}, учасників: ${res.updatedCountries}, профілів: ${res.updatedHistories}.`
                : 'Усі коди та назви країн вже коректні.'
            );
            setConfirmRepairOpen(false);
          } catch (err) {
            notify(
              'error',
              'Помилка виправлення',
              err instanceof Error ? err.message : 'Спробуйте ще раз.'
            );
          } finally {
            setRepairing(false);
          }
        }}
      />
    </div>
  );
}
