import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  IdCard,
  Layers,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Ticket,
  Tv,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  submitJuryBallot,
  submitOpenTeleVote,
  submitStageJuryBallot,
  submitStageOpenTeleVote,
  submitStageTeleVoteAtomic,
  submitTeleVoteAtomic,
  verifyVotingCodeDoc,
} from '../../lib/firestoreService';
import { FirestoreVotingCode, VoteAllocation } from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { PassportCardPanel } from './PassportCardPanel';

interface VotingViewProps {
  onBack?: () => void;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

export function VotingView({ onBack, onSignIn, notify }: VotingViewProps) {
  const {
    user,
    profile,
    isAdmin,
    config,
    countries,
    juryVotes,
    teleVotes,
    scheduleEvents,
    activeStage,
    activeStageJuryVotes,
    activeStageTeleVotes,
  } = useFirebase();
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const [mode, setMode] = useState<'jury' | 'tele'>('jury');
  const [passportModal, setPassportModal] = useState<{
    template: 'voted' | 'passport';
    countryId?: string;
  } | null>(null);

  const stageParticipantSet = useMemo(
    () => (activeStage ? new Set(activeStage.participantCountryIds) : null),
    [activeStage]
  );
  const stageVoterSet = useMemo(
    () => (activeStage ? new Set(activeStage.voterCountryIds) : null),
    [activeStage]
  );

  const stageTargetCountries = useMemo(
    () =>
      stageParticipantSet
        ? countries.filter((c) => stageParticipantSet.has(c.id))
        : countries,
    [countries, stageParticipantSet]
  );

  const activeJuryVotes = activeStage ? activeStageJuryVotes : juryVotes;
  const activeTeleVotes = activeStage ? activeStageTeleVotes : teleVotes;
  const effectiveJuryOpen = activeStage
    ? activeStage.allowJury && activeStage.juryOpen
    : config.juryOpen;
  const effectiveTeleOpen = activeStage
    ? activeStage.allowTele && activeStage.teleOpen
    : config.teleOpen;

  const userAssignedAll = useMemo(() => {
    if (!user) return [];
    if (isAdmin) return countries;
    const ids = new Set(profile?.assignedCountryIds || []);
    return countries.filter((c) => ids.has(c.id));
  }, [user, isAdmin, profile, countries]);

  const assignedCountries = useMemo(() => {
    if (!stageVoterSet) return userAssignedAll;
    if (isAdmin) {
      return stageVoterSet.size > 0
        ? countries.filter((c) => stageVoterSet.has(c.id))
        : countries;
    }
    return userAssignedAll.filter((c) => stageVoterSet.has(c.id));
  }, [stageVoterSet, isAdmin, countries, userAssignedAll]);

  const [selectedFromId, setSelectedFromId] = useState('');
  const [juryMap, setJuryMap] = useState<Record<number, string>>({});
  const [activeJurySlot, setActiveJurySlot] = useState<number | null>(null);
  const [jurySearch, setJurySearch] = useState('');
  const [juryOnlyUnpicked, setJuryOnlyUnpicked] = useState(false);
  const [juryBusy, setJuryBusy] = useState(false);
  const [confirmClearJury, setConfirmClearJury] = useState(false);
  const [confirmClearTele, setConfirmClearTele] = useState(false);

  useEffect(() => {
    if (assignedCountries.length > 0 && !assignedCountries.some((c) => c.id === selectedFromId)) {
      setSelectedFromId(assignedCountries[0].id);
    } else if (assignedCountries.length === 0 && selectedFromId) {
      setSelectedFromId('');
    }
  }, [assignedCountries, selectedFromId]);

  const activeFromCountry = assignedCountries.find((c) => c.id === selectedFromId) || null;
  const existingBallot = useMemo(
    () => activeJuryVotes.find((v) => v.fromCountryId === selectedFromId) || null,
    [activeJuryVotes, selectedFromId]
  );

  const blockedCountrySet = useMemo(() => {
    if (isAdmin) return new Set<string>();
    return new Set(profile?.blockedCountryIds || []);
  }, [isAdmin, profile?.blockedCountryIds]);

  const blockedCountriesList = useMemo(
    () => stageTargetCountries.filter((c) => blockedCountrySet.has(c.id)),
    [stageTargetCountries, blockedCountrySet]
  );

  const eligibleJuryTargets = useMemo(
    () =>
      stageTargetCountries.filter(
        (c) => c.id !== selectedFromId && !blockedCountrySet.has(c.id)
      ),
    [stageTargetCountries, selectedFromId, blockedCountrySet]
  );

  const juryScale = useMemo(() => {
    const sorted = [...config.juryPoints].sort((a, b) => b - a);
    return sorted.slice(0, Math.min(sorted.length, eligibleJuryTargets.length));
  }, [config.juryPoints, eligibleJuryTargets.length]);

  useEffect(() => {
    if (!existingBallot) {
      setJuryMap({});
      setActiveJurySlot(juryScale[0] ?? null);
      return;
    }
    const next: Record<number, string> = {};
    existingBallot.allocations.forEach((a) => {
      next[a.points] = a.countryId;
    });
    setJuryMap(next);
    const firstEmpty = juryScale.find((pts) => !next[pts]);
    setActiveJurySlot(firstEmpty ?? juryScale[0] ?? null);
  }, [existingBallot, selectedFromId, juryScale, activeStage?.id]);

  const countryById = useMemo(() => new Map(countries.map((c) => [c.id, c])), [countries]);

  const pointsByCountryForJury = useMemo(() => {
    const m = new Map<string, number>();
    Object.entries(juryMap).forEach(([pts, cid]) => {
      if (cid) m.set(cid, Number(pts));
    });
    return m;
  }, [juryMap]);

  const juryLocked = Boolean(existingBallot?.locked) && !isAdmin;
  const juryInteractiveDisabled =
    juryLocked ||
    (activeStage ? !activeStage.allowJury || (!activeStage.juryOpen && !isAdmin) : !config.juryOpen && !isAdmin);
  const juryFilledCount = juryScale.filter((pts) => Boolean(juryMap[pts])).length;
  const juryReady = juryScale.length > 0 && juryFilledCount === juryScale.length;

  const filteredJuryTargets = useMemo(() => {
    const q = jurySearch.trim().toLowerCase();
    return eligibleJuryTargets.filter((c) => {
      if (juryOnlyUnpicked && pointsByCountryForJury.has(c.id)) return false;
      if (!q) return true;
      return (
        c.nameUk.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q) ||
        c.songTitle.toLowerCase().includes(q)
      );
    });
  }, [eligibleJuryTargets, jurySearch, juryOnlyUnpicked, pointsByCountryForJury]);

  const handleAssignJury = (pts: number, targetId: string) => {
    if (juryInteractiveDisabled) return;
    setJuryMap((prev) => {
      const next = { ...prev };
      if (targetId) {
        for (const k of Object.keys(next)) {
          const num = Number(k);
          if (num !== pts && next[num] === targetId) delete next[num];
        }
        next[pts] = targetId;
      } else {
        delete next[pts];
      }
      const nextEmpty = juryScale.find((s) => !next[s]);
      setActiveJurySlot(nextEmpty ?? pts);
      return next;
    });
  };

  const handleClickJuryCountry = (targetId: string) => {
    if (juryInteractiveDisabled) return;
    const currentPts = pointsByCountryForJury.get(targetId);
    if (currentPts !== undefined && activeJurySlot === currentPts) {
      handleAssignJury(currentPts, '');
      setActiveJurySlot(currentPts);
      return;
    }
    const targetSlot =
      activeJurySlot !== null && juryScale.includes(activeJurySlot)
        ? activeJurySlot
        : juryScale.find((s) => !juryMap[s]) ?? juryScale[0];
    if (targetSlot === undefined) return;
    handleAssignJury(targetSlot, targetId);
  };

  const handleSubmitJury = async () => {
    if (!user || !activeFromCountry || !juryReady) return;
    const hasBlocked = juryScale.some((pts) => blockedCountrySet.has(juryMap[pts]));
    if (hasBlocked) {
      notify(
        'voting',
        'Заборонена країна',
        'Адміністратор обмежив голосування за одну або кілька вибраних країн.'
      );
      return;
    }
    setJuryBusy(true);
    try {
      const allocations: VoteAllocation[] = juryScale.map((pts) => ({
        countryId: juryMap[pts],
        points: pts,
      }));
      if (activeStage) {
        await submitStageJuryBallot(activeStage.id, {
          fromCountryId: activeFromCountry.id,
          memberId: user.uid,
          voterName: profile?.displayName || user.displayName || 'Журі',
          allocations,
        });
      } else {
        await submitJuryBallot({
          fromCountryId: activeFromCountry.id,
          memberId: user.uid,
          voterName: profile?.displayName || user.displayName || 'Журі',
          allocations,
        });
      }
      notify(
        'success',
        'Збережено',
        activeStage
          ? `Бали журі для «${activeFromCountry.nameUk}» в етапі «${activeStage.title}» зараховано.`
          : `Бали журі для «${activeFromCountry.nameUk}» зараховано.`
      );
      setPassportModal({ template: 'voted', countryId: activeFromCountry.id });
    } catch (err) {
      notify(
        'voting',
        'Помилка голосування',
        err instanceof Error ? err.message : 'Не вдалося зберегти бали журі.'
      );
    } finally {
      setJuryBusy(false);
    }
  };

  // Televote state
  const teleRequireCode = Boolean(config.teleRequireCode);
  const rawTeleBlockedLimit =
    typeof config.teleBlockedCount === 'number' ? config.teleBlockedCount : 3;
  const teleBlockedLimit = Math.min(
    Math.max(0, stageTargetCountries.length - 1),
    Math.max(0, Math.floor(rawTeleBlockedLimit))
  );

  const [codeInput, setCodeInput] = useState('');
  const [verifiedCode, setVerifiedCode] = useState<FirestoreVotingCode | null>(null);
  const [teleBlockedIds, setTeleBlockedIds] = useState<string[]>([]);
  const [teleBlockedConfirmed, setTeleBlockedConfirmed] = useState(false);
  const [teleBlockedSearch, setTeleBlockedSearch] = useState('');
  const [teleSubmittedNow, setTeleSubmittedNow] = useState(false);
  const [teleMap, setTeleMap] = useState<Record<number, string>>({});
  const [activeTeleSlotIdx, setActiveTeleSlotIdx] = useState<number>(0);
  const [teleFlex, setTeleFlex] = useState<Record<string, number>>({});
  const [teleSearch, setTeleSearch] = useState('');
  const [teleBusy, setTeleBusy] = useState(false);

  useEffect(() => {
    setTeleSubmittedNow(false);
    setTeleBlockedConfirmed(false);
    setTeleBlockedIds([]);
    setTeleMap({});
    setTeleFlex({});
    setActiveTeleSlotIdx(0);
    setConfirmClearJury(false);
    setConfirmClearTele(false);
    if (activeStage) {
      if (!activeStage.allowJury && activeStage.allowTele) {
        setMode('tele');
      } else if (activeStage.allowJury && !activeStage.allowTele) {
        setMode('jury');
      }
    }
  }, [activeStage?.id, activeStage?.allowJury, activeStage?.allowTele]);

  const adminLockedTeleBlocks = useMemo(() => {
    if (!user || isAdmin) return [];
    const validIds = new Set(stageTargetCountries.map((c) => c.id));
    return (profile?.blockedCountryIds || []).filter((id) => validIds.has(id));
  }, [user, isAdmin, profile?.blockedCountryIds, stageTargetCountries]);

  useEffect(() => {
    if (teleRequireCode) return;
    if (adminLockedTeleBlocks.length === 0) return;
    setTeleBlockedIds((prev) => {
      const merged = Array.from(new Set([...adminLockedTeleBlocks, ...prev])).filter((id) =>
        stageTargetCountries.some((c) => c.id === id)
      );
      return teleBlockedLimit > 0 ? merged.slice(0, Math.max(teleBlockedLimit, adminLockedTeleBlocks.length)) : adminLockedTeleBlocks;
    });
  }, [adminLockedTeleBlocks, stageTargetCountries, teleBlockedLimit, teleRequireCode]);

  const effectiveTeleBlockedIds = useMemo(() => {
    if (teleRequireCode) return [];
    const validIds = new Set(stageTargetCountries.map((c) => c.id));
    return Array.from(new Set([...adminLockedTeleBlocks, ...teleBlockedIds])).filter((id) =>
      validIds.has(id)
    );
  }, [teleRequireCode, stageTargetCountries, adminLockedTeleBlocks, teleBlockedIds]);

  const effectiveTeleBlockedSet = useMemo(
    () => new Set(effectiveTeleBlockedIds),
    [effectiveTeleBlockedIds]
  );

  const existingOpenBallot = useMemo(() => {
    if (!user) return null;
    return activeTeleVotes.find((v) => v.id === `open_${user.uid}`) || null;
  }, [user, activeTeleVotes]);

  const needsBlockedSelection =
    !teleRequireCode &&
    teleBlockedLimit > 0 &&
    !teleBlockedConfirmed &&
    adminLockedTeleBlocks.length < teleBlockedLimit;

  const canVoteTele =
    effectiveTeleOpen &&
    stageTargetCountries.length > 0 &&
    (teleRequireCode
      ? Boolean(verifiedCode)
      : Boolean(user) && !existingOpenBallot && !teleSubmittedNow && !needsBlockedSelection);

  const filteredBlockedPicker = useMemo(() => {
    const q = teleBlockedSearch.trim().toLowerCase();
    if (!q) return stageTargetCountries;
    return stageTargetCountries.filter(
      (c) =>
        c.nameUk.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q)
    );
  }, [stageTargetCountries, teleBlockedSearch]);

  const teleEligible = useMemo(() => {
    if (teleRequireCode) {
      if (config.teleRestrictOwnCountry && verifiedCode?.homeCountryId) {
        return stageTargetCountries.filter((c) => c.id !== verifiedCode.homeCountryId);
      }
      return stageTargetCountries;
    }
    return stageTargetCountries.filter((c) => !effectiveTeleBlockedSet.has(c.id));
  }, [
    stageTargetCountries,
    teleRequireCode,
    config.teleRestrictOwnCountry,
    verifiedCode,
    effectiveTeleBlockedSet,
  ]);

  const filteredTeleEligible = useMemo(() => {
    const q = teleSearch.trim().toLowerCase();
    if (!q) return teleEligible;
    return teleEligible.filter(
      (c) =>
        c.nameUk.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.artist.toLowerCase().includes(q) ||
        c.songTitle.toLowerCase().includes(q)
    );
  }, [teleEligible, teleSearch]);

  const teleRequiredCount = Math.min(config.teleCountryCount, teleEligible.length);
  const teleSlots = useMemo(
    () =>
      [...config.teleFixedDistribution]
        .slice(0, teleRequiredCount)
        .sort((a, b) => b - a),
    [config.teleFixedDistribution, teleRequiredCount]
  );

  const maxTeleSlotPts = teleSlots[0] ?? 0;

  const juryTopCountryIds = useMemo(() => {
    if (config.blockTeleTopForJuryTop === false || !user) return new Set<string>();
    const assignedIds = new Set(userAssignedAll.map((c) => c.id));
    const out = new Set<string>();
    for (const ballot of activeJuryVotes) {
      const isOwnBallot =
        ballot.memberId === user.uid || (!isAdmin && assignedIds.has(ballot.fromCountryId));
      if (!isOwnBallot || !ballot.allocations || ballot.allocations.length === 0) continue;
      const maxPts = Math.max(...ballot.allocations.map((a) => a.points));
      for (const alloc of ballot.allocations) {
        if (alloc.points === maxPts) {
          out.add(alloc.countryId);
        }
      }
    }
    return out;
  }, [config.blockTeleTopForJuryTop, user, isAdmin, userAssignedAll, activeJuryVotes]);

  const blockTeleTopActive = config.blockTeleTopForJuryTop !== false && juryTopCountryIds.size > 0;
  const juryTopCountryNames = useMemo(
    () =>
      Array.from(juryTopCountryIds)
        .map((id) => countryById.get(id)?.nameUk)
        .filter((name): name is string => Boolean(name)),
    [juryTopCountryIds, countryById]
  );

  const teleSlotByCountry = useMemo(() => {
    const m = new Map<string, { idx: number; pts: number }>();
    teleSlots.forEach((pts, idx) => {
      const cid = teleMap[idx];
      if (cid) m.set(cid, { idx, pts });
    });
    return m;
  }, [teleSlots, teleMap]);

  const flexEntries = Object.entries(teleFlex).filter(([, v]) => v > 0);
  const flexSum = flexEntries.reduce((acc, [, v]) => acc + v, 0);
  const flexRemaining = Math.max(0, config.teleTotalPoints - flexSum);
  const maxFlexVal = flexEntries.reduce((m, [, v]) => Math.max(m, v), 0);

  const teleReady =
    config.teleMode === 'fixed'
      ? teleSlots.length > 0 && teleSlots.every((_, idx) => Boolean(teleMap[idx]))
      : flexEntries.length === teleRequiredCount && flexSum === config.teleTotalPoints;

  const handleAssignTeleFixed = (slotIdx: number, targetId: string) => {
    if (
      targetId &&
      blockTeleTopActive &&
      teleSlots[slotIdx] === maxTeleSlotPts &&
      juryTopCountryIds.has(targetId)
    ) {
      notify(
        'voting',
        'Найвищий бал заборонено',
        `Ви вже поставили максимальний бал журі цій країні — оберіть іншу країну для оцінки ${maxTeleSlotPts} або призначте їй нижчий бал.`
      );
      return;
    }
    setTeleMap((prev) => {
      const next = { ...prev };
      if (targetId) {
        Object.keys(next).forEach((k) => {
          const idxNum = Number(k);
          if (idxNum !== slotIdx && next[idxNum] === targetId) delete next[idxNum];
        });
        next[slotIdx] = targetId;
      } else {
        delete next[slotIdx];
      }
      const nextEmpty = teleSlots.findIndex((_, i) => !next[i]);
      setActiveTeleSlotIdx(nextEmpty >= 0 ? nextEmpty : slotIdx);
      return next;
    });
  };

  const handleClickTeleFixedCountry = (targetId: string) => {
    const existing = teleSlotByCountry.get(targetId);
    if (existing && activeTeleSlotIdx === existing.idx) {
      handleAssignTeleFixed(existing.idx, '');
      setActiveTeleSlotIdx(existing.idx);
      return;
    }
    const targetIdx =
      activeTeleSlotIdx >= 0 && activeTeleSlotIdx < teleSlots.length
        ? activeTeleSlotIdx
        : Math.max(
            0,
            teleSlots.findIndex((_, i) => !teleMap[i])
          );
    handleAssignTeleFixed(targetIdx, targetId);
  };

  const handleAdjustFlex = (countryId: string, desiredVal: number) => {
    const sanitized = Math.max(0, Math.floor(desiredVal));
    const current = teleFlex[countryId] || 0;
    const activeCountries = Object.values(teleFlex).filter((v) => v > 0).length;
    if (current === 0 && sanitized > 0 && activeCountries >= teleRequiredCount) {
      notify(
        'validation',
        'Ліміт країн',
        `У цьому голосуванні можна обрати рівно ${teleRequiredCount} країн.`
      );
      return;
    }
    const otherSum = flexSum - current;
    const capped = Math.min(sanitized, Math.max(0, config.teleTotalPoints - otherSum));
    setTeleFlex((prev) => {
      const next = { ...prev };
      if (capped <= 0) delete next[countryId];
      else next[countryId] = capped;
      return next;
    });
  };

  const handleVerifyCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setTeleBusy(true);
    try {
      const rec = await verifyVotingCodeDoc(codeInput);
      setVerifiedCode(rec);
      setTeleMap({});
      setActiveTeleSlotIdx(0);
      setTeleFlex({});
      notify('success', 'Код підтверджено', `Можете розподілити бали за кодом ${rec.code}.`);
    } catch (err) {
      notify(
        'voting',
        'Код недійсний',
        err instanceof Error ? err.message : 'Перевірте код і спробуйте ще раз.'
      );
    } finally {
      setTeleBusy(false);
    }
  };

  const handleToggleTeleBlocked = (countryId: string) => {
    if (adminLockedTeleBlocks.includes(countryId)) {
      notify('info', 'Закріплено адміністратором', 'Цю країну вже заборонено для вашого акаунта.');
      return;
    }
    setTeleBlockedIds((prev) => {
      if (prev.includes(countryId)) {
        return prev.filter((id) => id !== countryId);
      }
      if (effectiveTeleBlockedIds.length >= teleBlockedLimit) {
        notify(
          'validation',
          'Ліміт досягнуто',
          `Потрібно обрати рівно ${teleBlockedLimit} країн-учасниць.`
        );
        return prev;
      }
      return [...prev, countryId];
    });
  };

  const handleConfirmTeleBlocked = () => {
    if (effectiveTeleBlockedIds.length < teleBlockedLimit) {
      notify(
        'validation',
        'Оберіть ще країни',
        `Оберіть ${teleBlockedLimit} країн-учасниць, за які не можна голосувати.`
      );
      return;
    }
    // Clear any previously assigned points that belonged to newly blocked countries
    const blocked = new Set(effectiveTeleBlockedIds);
    setTeleMap((prev) => {
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([k, cid]) => {
        if (cid && !blocked.has(cid)) next[Number(k)] = cid;
      });
      return next;
    });
    setTeleFlex((prev) => {
      const next: Record<string, number> = {};
      Object.entries(prev).forEach(([cid, val]) => {
        if (!blocked.has(cid) && val > 0) next[cid] = val;
      });
      return next;
    });
    setActiveTeleSlotIdx(0);
    setTeleBlockedConfirmed(true);
  };

  const handleSubmitTele = async () => {
    if (!teleReady) return;
    if (teleRequireCode && !verifiedCode) return;
    if (!teleRequireCode && !user) {
      onSignIn();
      return;
    }
    setTeleBusy(true);
    try {
      const allocations: VoteAllocation[] =
        config.teleMode === 'fixed'
          ? teleSlots.map((pts, idx) => ({ countryId: teleMap[idx], points: pts }))
          : flexEntries.map(([countryId, points]) => ({ countryId, points }));

      if (blockTeleTopActive && allocations.length > 0) {
        const maxTeleAlloc = Math.max(...allocations.map((a) => a.points));
        const conflict = allocations.find(
          (a) => a.points === maxTeleAlloc && juryTopCountryIds.has(a.countryId)
        );
        if (conflict) {
          const cname = countryById.get(conflict.countryId)?.nameUk || 'обраної країни';
          notify(
            'voting',
            'Найвищий бал заборонено',
            `Ви вже поставили максимальний бал журі для «${cname}», тому в телеголосуванні вона не може отримати найвищу оцінку (${maxTeleAlloc}).`
          );
          return;
        }
      }

      if (teleRequireCode && verifiedCode) {
        if (activeStage) {
          await submitStageTeleVoteAtomic(activeStage.id, {
            code: verifiedCode.code,
            homeCountryId: verifiedCode.homeCountryId,
            voterLabel: profile?.displayName || verifiedCode.label || 'Глядач',
            allocations,
          });
        } else {
          await submitTeleVoteAtomic({
            code: verifiedCode.code,
            homeCountryId: verifiedCode.homeCountryId,
            voterLabel: profile?.displayName || verifiedCode.label || 'Глядач',
            allocations,
          });
        }
        const homeCountryId = verifiedCode.homeCountryId;
        setVerifiedCode(null);
        setCodeInput('');
        setTeleMap({});
        setTeleFlex({});
        notify('success', 'Голос зараховано', 'Ваш телеголос збережено у хмарній базі даних.');
        setPassportModal({ template: 'voted', countryId: homeCountryId || undefined });
      } else {
        if (teleBlockedLimit > 0 && effectiveTeleBlockedIds.length < teleBlockedLimit) {
          notify(
            'validation',
            'Вкажіть заборонені країни',
            `Оберіть ${teleBlockedLimit} країн-учасниць, за які не можна голосувати.`
          );
          return;
        }
        const hasBlocked = allocations.some((a) => effectiveTeleBlockedSet.has(a.countryId));
        if (hasBlocked) {
          notify(
            'voting',
            'Заборонена країна',
            'Не можна голосувати за обрані заборонені країни-учасниці.'
          );
          return;
        }
        if (activeStage) {
          await submitStageOpenTeleVote(activeStage.id, {
            voterLabel: profile?.displayName || user?.displayName || 'Глядач',
            blockedCountryIds: effectiveTeleBlockedIds,
            allocations,
          });
        } else {
          await submitOpenTeleVote({
            voterLabel: profile?.displayName || user?.displayName || 'Глядач',
            blockedCountryIds: effectiveTeleBlockedIds,
            allocations,
          });
        }
        setTeleSubmittedNow(true);
        setTeleMap({});
        setTeleFlex({});
        notify('success', 'Голос зараховано', 'Ваш телеголос збережено у хмарній базі даних.');
        setPassportModal({ template: 'voted', countryId: effectiveTeleBlockedIds[0] || undefined });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const isAlready = msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient');
      notify(
        'voting',
        isAlready ? 'Бюлетень уже подано або закрито' : 'Помилка',
        isAlready
          ? 'Ви вже подали телеголос у цьому етапі або голосування зараз закрите.'
          : msg || 'Не вдалося зберегти голос.'
      );
    } finally {
      setTeleBusy(false);
    }
  };

  const juryMaxPts = juryScale[0] ?? 12;

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border)] pb-4">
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
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink)]">
              Голосування
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Оберіть бал і натисніть на країну-учасницю — розподіл оновлюється миттєво.
            </p>
          </div>
        </div>

        <div className="flex items-center border border-[var(--border)] bg-[var(--surface)] rounded-xl p-1 text-xs shrink-0">
          <button
            type="button"
            onClick={() => setMode('jury')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'jury'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Журі / куратори</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('tele')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              mode === 'tele'
                ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <Tv className="w-3.5 h-3.5" />
            <span>Телеголосування</span>
          </button>
        </div>
      </div>

      {/* Active Stage Banner (if admin activated a stage) */}
      {activeStage && (
        <div className="min-card px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-l-[var(--accent)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-4 h-4 text-[var(--accent)] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-[var(--ink)] truncate">
                Поточний етап: {activeStage.title}
              </div>
              <div className="text-[11px] text-[var(--ink-muted)] font-tabular">
                Учасників у етапі: {stageTargetCountries.length} · Голосують:{' '}
                {activeStage.voterCountryIds.length}
                {activeStage.qualifiersCount > 0 ? ` · Проходять далі: ТОП-${activeStage.qualifiersCount}` : ''}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold shrink-0">
            <span className={effectiveJuryOpen ? 'text-[var(--ok)]' : 'text-[var(--ink-muted)]'}>
              Журі: {activeStage.allowJury ? (activeStage.juryOpen ? 'відкрито' : 'закрито') : 'вимк.'}
            </span>
            <span className={effectiveTeleOpen ? 'text-[var(--ok)]' : 'text-[var(--ink-muted)]'}>
              Теле: {activeStage.allowTele ? (activeStage.teleOpen ? 'відкрито' : 'закрито') : 'вимк.'}
            </span>
          </div>
        </div>
      )}

      {/* Deadline & Ballot Status Reminder Card */}
      {(() => {
        const activeTargetIso = (() => {
          if (config.countdownTarget) {
            const ms = Date.parse(config.countdownTarget);
            if (Number.isFinite(ms) && ms > nowMs) {
              return { iso: config.countdownTarget, title: config.countdownTitle || 'До завершення етапу' };
            }
          }
          const upcoming = [...scheduleEvents]
            .filter((e) => e.public && (e.endDate || e.startDate))
            .map((e) => ({
              evt: e,
              ms: Date.parse(e.endDate || e.startDate || ''),
            }))
            .filter((x) => Number.isFinite(x.ms) && x.ms > nowMs)
            .sort((a, b) => a.ms - b.ms)[0];
          if (upcoming) {
            return {
              iso: upcoming.evt.endDate || upcoming.evt.startDate,
              title: upcoming.evt.title || 'Найближчий дедлайн',
            };
          }
          return null;
        })();

        const diffSec = activeTargetIso
          ? Math.max(0, Math.floor((Date.parse(activeTargetIso.iso) - nowMs) / 1000))
          : null;
        const dd = diffSec !== null ? Math.floor(diffSec / 86400) : 0;
        const hh = diffSec !== null ? Math.floor((diffSec % 86400) / 3600) : 0;
        const mm = diffSec !== null ? Math.floor((diffSec % 3600) / 60) : 0;
        const ss = diffSec !== null ? diffSec % 60 : 0;

        const submittedIdSet = new Set(activeJuryVotes.map((v) => v.fromCountryId));
        const allVotersList = activeStage
          ? activeStage.voterCountryIds.length > 0
            ? countries.filter((c) => activeStage.voterCountryIds.includes(c.id))
            : countries
          : countries;
        const pendingAll = allVotersList.filter((c) => !submittedIdSet.has(c.id));
        const myPending = !isAdmin
          ? assignedCountries.filter((c) => !submittedIdSet.has(c.id))
          : [];
        const mySubmittedCount = !isAdmin
          ? assignedCountries.filter((c) => submittedIdSet.has(c.id)).length
          : 0;

        const showCountdown = Boolean(activeTargetIso && diffSec !== null && diffSec > 0);
        const showMyReminder = Boolean(user && !isAdmin && assignedCountries.length > 0);
        const showAdminProgress = Boolean(isAdmin && allVotersList.length > 0);
        if (!showCountdown && !showMyReminder && !showAdminProgress) return null;

        return (
          <div className="min-card px-4 sm:px-5 py-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {showCountdown && activeTargetIso && (
                <div className="flex items-center gap-2.5 min-w-0">
                  <Clock className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)] truncate">
                      {activeTargetIso.title}
                    </div>
                    <div className="font-tabular text-sm sm:text-base font-extrabold text-[var(--ink)]">
                      {dd > 0 ? `${dd} дн ` : ''}
                      {String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
                    </div>
                  </div>
                </div>
              )}

              {showMyReminder && (
                <div className="text-xs font-semibold flex flex-wrap items-center gap-2">
                  {myPending.length === 0 ? (
                    <span className="inline-flex items-center gap-1.5 text-[var(--ok)]">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Усі ваші бюлетені журі здано ({mySubmittedCount}/{assignedCountries.length})</span>
                    </span>
                  ) : (
                    <span className="text-[var(--warn)]">
                      Нагадування: ще не здано журі для{' '}
                      <strong className="text-[var(--ink)]">
                        {myPending.map((c) => c.nameUk).join(', ')}
                      </strong>
                    </span>
                  )}
                </div>
              )}

              {showAdminProgress && (
                <div className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Прогрес журі:{' '}
                  <span className="font-tabular font-extrabold text-[var(--ink)]">
                    {allVotersList.length - pendingAll.length}/{allVotersList.length}
                  </span>
                </div>
              )}
            </div>

            {showAdminProgress && pendingAll.length > 0 && (
              <div className="pt-2.5 border-t border-[var(--border)] flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-semibold text-[var(--ink-muted)] mr-1">
                  Очікуємо бюлетень:
                </span>
                {pendingAll.slice(0, 14).map((c) => (
                  <span
                    key={`wait_${c.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 font-semibold text-[var(--ink)]"
                  >
                    <CountryFlag code={c.code} size="sm" />
                    <span>{c.code}</span>
                  </span>
                ))}
                {pendingAll.length > 14 && (
                  <span className="font-tabular text-[var(--ink-muted)]">
                    +{pendingAll.length - 14}
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* JURY VOTING */}
      {mode === 'jury' && (
        <div className="space-y-5">
          {activeStage && !activeStage.allowJury ? (
            <div className="min-card p-8 text-center space-y-2">
              <Lock className="w-7 h-7 text-[var(--ink-muted)] mx-auto" />
              <div className="text-sm font-bold text-[var(--ink)]">
                У етапі «{activeStage.title}» голосування журі вимкнено
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Перемкніться на вкладку «Телеголосування», якщо воно відкрите для цього етапу.
              </p>
            </div>
          ) : activeStage && stageTargetCountries.length === 0 ? (
            <div className="min-card p-8 text-center space-y-2">
              <div className="text-sm font-bold text-[var(--ink)]">
                У етапі «{activeStage.title}» ще не вибрано країн-учасниць
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Адміністратор має додати країни до списку учасників цього етапу.
              </p>
            </div>
          ) : !user ? (
            <div className="min-card p-8 sm:p-10 text-center space-y-4">
              <Award className="w-8 h-8 text-[var(--accent)] mx-auto" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  Кабінет голосування журі
                </h2>
                <p className="text-sm text-[var(--ink-muted)] max-w-md mx-auto">
                  Увійдіть через Google, щоб побачити закріплені за вами країни та подати офіційні бали.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="min-btn-primary px-5 py-2.5 text-sm cursor-pointer"
              >
                Увійти через Google
              </button>
            </div>
          ) : assignedCountries.length === 0 ? (
            <div className="min-card p-8 text-center space-y-2">
              <div className="text-sm font-semibold text-[var(--ink)]">
                {activeStage && userAssignedAll.length > 0
                  ? `Ваші країни не голосують у етапі «${activeStage.title}»`
                  : 'За вашим акаунтом ще не закріплено країн'}
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                {activeStage && userAssignedAll.length > 0
                  ? 'У цьому півфіналі або турі голосують лише країни зі списку допущених виборців етапу.'
                  : 'Попросіть адміністратора призначити вас куратором або журі та вибрати країну у панелі адміністрування.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {!effectiveJuryOpen && !isAdmin && (
                <div className="min-card px-4 py-3 text-sm text-[var(--warn)] flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Голосування журі наразі закрито адміністратором.</span>
                </div>
              )}

              {/* Assigned countries bar */}
              <div className="min-card p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {assignedCountries.map((c) => {
                    const active = c.id === selectedFromId;
                    const voted = activeJuryVotes.some((v) => v.fromCountryId === c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedFromId(c.id)}
                        className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold border cursor-pointer transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                            : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <CountryFlag code={c.code} size="sm" />
                        <span>{c.nameUk}</span>
                        {voted && (
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${
                              active ? 'text-[var(--accent-ink)]' : 'text-[var(--ok)]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {activeFromCountry && (
                  <div className="flex items-center gap-3 text-xs font-tabular">
                    <span className="text-[var(--ink-muted)]">Заповнено:</span>
                    <span className="font-bold text-[var(--ink)]">
                      {juryFilledCount} / {juryScale.length}
                    </span>
                  </div>
                )}
              </div>

              {activeFromCountry && (
                <div className="space-y-4">
                  {blockedCountriesList.length > 0 && (
                    <div className="rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-xs text-[var(--danger)] space-y-1">
                      <div className="font-bold">Обмеження від адміністратора для вашого журі:</div>
                      <div>
                        Заборонено голосувати за:{' '}
                        {blockedCountriesList.map((c) => `${c.nameUk} (${c.code})`).join(', ')}.
                      </div>
                    </div>
                  )}

                  {juryLocked && (
                    <div className="min-card px-4 py-3 text-xs text-[var(--ok)] flex flex-wrap items-center justify-between gap-3 font-medium">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          Бюлетень країни «{activeFromCountry.nameUk}» подано та заблоковано. Для змін зверніться до адміністратора.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPassportModal({
                            template: 'passport',
                            countryId: activeFromCountry.id,
                          })
                        }
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[var(--ink)] cursor-pointer whitespace-nowrap"
                      >
                        <IdCard className="w-3.5 h-3.5 text-[var(--accent)]" />
                        <span>Паспорт PNG</span>
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Left: Interactive Points Rack */}
                    <div className="lg:col-span-5 min-card p-4 sm:p-5 space-y-4 lg:sticky lg:top-24">
                      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CountryFlag code={activeFromCountry.code} size="md" />
                          <div className="min-w-0">
                            <h2 className="font-display text-sm font-bold text-[var(--ink)] truncate">
                              Бюлетень: {activeFromCountry.nameUk}
                            </h2>
                            <div className="text-[11px] text-[var(--ink-muted)]">
                              Натисніть на слот і виберіть країну праворуч
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Completion progress */}
                      <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] transition-all duration-300"
                          style={{
                            width: `${
                              juryScale.length
                                ? Math.round((juryFilledCount / juryScale.length) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>

                      <div className="space-y-2 max-h-[480px] overflow-y-auto min-scroll pr-1">
                        {juryScale.map((pts) => {
                          const assignedId = juryMap[pts] || '';
                          const assignedCountry = assignedId ? countryById.get(assignedId) : null;
                          const isFocused = activeJurySlot === pts;
                          const isTop = pts === juryMaxPts;

                          return (
                            <div
                              key={pts}
                              onClick={() => !juryInteractiveDisabled && setActiveJurySlot(pts)}
                              className={`flex items-center gap-2.5 p-2 rounded-xl border transition-all ${
                                juryInteractiveDisabled ? 'opacity-75' : 'cursor-pointer'
                              } ${
                                isFocused
                                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25 bg-[var(--accent-soft)]'
                                  : assignedCountry
                                    ? 'border-[var(--border-strong)] bg-[var(--surface)]'
                                    : 'border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)] hover:border-[var(--accent)]'
                              }`}
                            >
                              <div
                                className={`w-10 h-9 rounded-lg font-tabular text-sm font-black flex items-center justify-center shrink-0 ${
                                  isTop
                                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                                    : 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                }`}
                              >
                                {pts}
                              </div>

                              {assignedCountry ? (
                                <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <CountryFlag code={assignedCountry.code} size="sm" />
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-[var(--ink)] truncate">
                                        {assignedCountry.nameUk}
                                      </div>
                                      <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                        {assignedCountry.artist}
                                      </div>
                                    </div>
                                  </div>
                                  {!juryInteractiveDisabled && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleAssignJury(pts, '');
                                        setActiveJurySlot(pts);
                                      }}
                                      className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer shrink-0"
                                      title="Прибрати вибір"
                                      aria-label={`Прибрати ${pts} балів`}
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="flex-1 min-w-0 text-xs text-[var(--ink-muted)]">
                                  {isFocused ? 'Оберіть країну зі списку →' : 'Вільне місце...'}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                        {confirmClearJury ? (
                          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-1.5 text-xs">
                            <span className="font-semibold text-[var(--danger)]">
                              Точно видалити всі оцінки?
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setJuryMap({});
                                setActiveJurySlot(juryScale[0] ?? null);
                                setConfirmClearJury(false);
                              }}
                              className="font-bold text-[var(--danger)] hover:underline cursor-pointer"
                            >
                              Так
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmClearJury(false)}
                              className="font-medium text-[var(--ink-secondary)] hover:underline cursor-pointer"
                            >
                              Скасувати
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={juryInteractiveDisabled || juryFilledCount === 0}
                            onClick={() => setConfirmClearJury(true)}
                            className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer disabled:opacity-40"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Очистити</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={juryInteractiveDisabled || !juryReady || juryBusy}
                          onClick={handleSubmitJury}
                          className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{juryBusy ? 'Збереження...' : 'Надіслати бали'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Right: Searchable Country Picker Grid */}
                    <div className="lg:col-span-7 min-card p-4 sm:p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="relative flex-1">
                          <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={jurySearch}
                            onChange={(e) => setJurySearch(e.target.value)}
                            placeholder="Пошук країни, артиста або пісні..."
                            className="min-input w-full pl-8 pr-3 py-2 text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setJuryOnlyUnpicked((v) => !v)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                            juryOnlyUnpicked
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                              : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                          }`}
                        >
                          Лише необрані
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredJuryTargets.map((c) => {
                          const assignedPts = pointsByCountryForJury.get(c.id);
                          const isPicked = assignedPts !== undefined;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              disabled={juryInteractiveDisabled}
                              onClick={() => handleClickJuryCountry(c.id)}
                              className={`text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-2.5 disabled:opacity-60 ${
                                juryInteractiveDisabled ? '' : 'cursor-pointer'
                              } ${
                                isPicked
                                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                  : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] hover:bg-[var(--surface)]'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <CountryFlag code={c.code} size="md" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[var(--ink)] truncate">
                                    <span className="font-tabular text-[var(--ink-muted)] mr-1">
                                      #{c.runningOrder}
                                    </span>
                                    {c.nameUk}
                                  </div>
                                  <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                                    {c.artist} · «{c.songTitle}»
                                  </div>
                                </div>
                              </div>

                              {isPicked ? (
                                <span className="font-tabular text-xs font-black px-2 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] shrink-0">
                                  {assignedPts}
                                </span>
                              ) : (
                                activeJurySlot !== null &&
                                !juryInteractiveDisabled && (
                                  <span className="font-tabular text-[11px] font-semibold text-[var(--ink-muted)] shrink-0">
                                    +{activeJurySlot}
                                  </span>
                                )
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TELEVOTE VOTING */}
      {mode === 'tele' && (
        <div className="space-y-5">
          {activeStage && !activeStage.allowTele ? (
            <div className="min-card p-8 text-center space-y-2">
              <Lock className="w-7 h-7 text-[var(--ink-muted)] mx-auto" />
              <div className="text-sm font-bold text-[var(--ink)]">
                У етапі «{activeStage.title}» телеголосування вимкнено
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                У цьому етапі бали виставляє лише журі або голосування тимчасово призупинено.
              </p>
            </div>
          ) : activeStage && stageTargetCountries.length === 0 ? (
            <div className="min-card p-8 text-center space-y-2">
              <div className="text-sm font-bold text-[var(--ink)]">
                У етапі «{activeStage.title}» ще не вибрано країн-учасниць
              </div>
              <p className="text-xs text-[var(--ink-muted)]">
                Адміністратор має додати країни до списку учасників цього етапу.
              </p>
            </div>
          ) : (
            <>
              {!effectiveTeleOpen && (
                <div className="min-card px-4 py-3 text-sm text-[var(--warn)] flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Телеголосування наразі закрито адміністратором.</span>
                </div>
              )}

              {teleRequireCode && !verifiedCode ? (
                <form
                  onSubmit={handleVerifyCode}
                  className="min-card p-6 sm:p-8 max-w-2xl mx-auto space-y-5"
                >
                  <div className="flex items-start gap-3">
                    <Ticket className="w-6 h-6 text-[var(--accent)] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                        Введіть код глядача
                      </h2>
                      <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                        {config.teleMode === 'fixed'
                          ? `Фіксований розподіл: ${teleSlots.join(' · ')} (усього ${config.teleTotalPoints} балів).`
                          : `Вільний розподіл: ${config.teleTotalPoints} балів між ${teleRequiredCount} країнами.`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <input
                      type="text"
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                      placeholder="SV09-XXXX-XXXX"
                      className="min-input font-tabular uppercase tracking-widest flex-1 px-4 py-2.5 text-sm"
                      disabled={!effectiveTeleOpen}
                    />
                    <button
                      type="submit"
                      disabled={teleBusy || !effectiveTeleOpen}
                      className="min-btn-primary px-5 py-2.5 text-sm cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {user ? 'Перевірити код' : 'Увійти та перевірити'}
                    </button>
                  </div>
                </form>
          ) : !teleRequireCode && !user ? (
            <div className="min-card p-8 sm:p-10 text-center max-w-2xl mx-auto space-y-4">
              <Tv className="w-8 h-8 text-[var(--accent)] mx-auto" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  Телеголосування
                </h2>
                <p className="text-sm text-[var(--ink-muted)] max-w-md mx-auto">
                  Увійдіть через Google, щоб проголосувати (1 голос на акаунт).
                  {teleBlockedLimit > 0
                    ? ` Перед голосуванням оберіть ${teleBlockedLimit} країн-учасниць, за які не можна голосувати.`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                className="min-btn-primary px-5 py-2.5 text-sm cursor-pointer"
              >
                Увійти через Google
              </button>
            </div>
          ) : !teleRequireCode && (existingOpenBallot || teleSubmittedNow) ? (
            <div className="min-card p-8 text-center max-w-2xl mx-auto space-y-4">
              <CheckCircle2 className="w-9 h-9 text-[var(--ok)] mx-auto" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[var(--ink)]">
                  Ваш телеголос зараховано
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Ви вже подали свій бюлетень у телеголосуванні.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPassportModal({
                    template: 'voted',
                    countryId:
                      existingOpenBallot?.homeCountryId || effectiveTeleBlockedIds[0] || undefined,
                  })
                }
                className="min-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
              >
                <IdCard className="w-3.5 h-3.5 text-[var(--accent)]" />
                <span>Картка PNG «Я проголосував»</span>
              </button>
            </div>
          ) : !teleRequireCode && needsBlockedSelection ? (
            <div className="min-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div className="space-y-1">
                  <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink)]">
                    Оберіть заборонені країни-учасниці
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    За обрані країни ({teleBlockedLimit}) не можна буде голосувати у вашому бюлетені.
                  </p>
                </div>
                <div className="font-tabular text-xs font-extrabold text-[var(--accent)] shrink-0">
                  Обрано: {effectiveTeleBlockedIds.length} / {teleBlockedLimit}
                </div>
              </div>

              <div className="relative max-w-sm">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={teleBlockedSearch}
                  onChange={(e) => setTeleBlockedSearch(e.target.value)}
                  placeholder="Пошук країни..."
                  className="min-input w-full pl-8 pr-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredBlockedPicker.map((c) => {
                  const selected = effectiveTeleBlockedSet.has(c.id);
                  const adminLocked = adminLockedTeleBlocks.includes(c.id);
                  return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={!effectiveTeleOpen}
                        onClick={() => handleToggleTeleBlocked(c.id)}
                        className={`text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50 ${
                          selected
                            ? 'border-[var(--danger)] bg-[var(--danger-bg)] text-[var(--danger)]'
                            : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CountryFlag code={c.code} size="md" />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[var(--ink)] truncate">
                              {c.nameUk}
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)] truncate">
                              {c.artist}
                            </div>
                          </div>
                        </div>
                        {selected && (
                          <span className="text-[11px] font-bold shrink-0">
                            {adminLocked ? 'Блок' : 'Заборонено'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border)]">
                  <button
                    type="button"
                    disabled={teleBlockedIds.length === 0}
                    onClick={() => setTeleBlockedIds(adminLockedTeleBlocks)}
                    className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer disabled:opacity-40"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Скинути вибір</span>
                  </button>
                  <button
                    type="button"
                    disabled={!effectiveTeleOpen || effectiveTeleBlockedIds.length < teleBlockedLimit}
                    onClick={handleConfirmTeleBlocked}
                    className="min-btn-primary px-5 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-45"
                  >
                    Перейти до голосування →
                  </button>
                </div>
              </div>
          ) : canVoteTele ? (
            <div className="space-y-4">
              {blockTeleTopActive && (
                <div className="min-card px-4 sm:px-5 py-3 flex items-start gap-2.5 text-xs text-[var(--ink-secondary)]">
                  <ShieldAlert className="w-4 h-4 text-[var(--warn)] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[var(--ink)]">Правило голосування:</strong> країнам, яким ви поставили найвищий бал у журі (
                    <strong className="text-[var(--ink)]">{juryTopCountryNames.join(', ')}</strong>), не можна ставити найвищу оцінку у телеголосуванні.
                  </span>
                </div>
              )}

              {/* Top status banner */}
              {teleRequireCode && verifiedCode && (
                <div className="min-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-[var(--ok)] shrink-0" />
                    <span className="font-bold text-[var(--ink)] font-tabular">
                      Код підтверджено: {verifiedCode.code}
                    </span>
                    {verifiedCode.label && (
                      <span className="text-[var(--ink-muted)]">· {verifiedCode.label}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setVerifiedCode(null)}
                    className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    Ввести інший код
                  </button>
                </div>
              )}

              {config.teleMode === 'fixed' ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Fixed Tele Slots */}
                  <div className="lg:col-span-5 min-card p-4 sm:p-5 space-y-4 lg:sticky lg:top-24">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                      <div className="text-sm font-display font-bold text-[var(--ink)]">
                        Ваш розподіл балів
                      </div>
                      <div className="flex items-center gap-3">
                        {!teleRequireCode && teleBlockedLimit > 0 && adminLockedTeleBlocks.length < teleBlockedLimit && (
                          <button
                            type="button"
                            onClick={() => setTeleBlockedConfirmed(false)}
                            className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            Змінити заборонені
                          </button>
                        )}
                        <div className="font-tabular text-xs font-bold text-[var(--accent)]">
                          {teleSlots.filter((_, idx) => Boolean(teleMap[idx])).length} /{' '}
                          {teleSlots.length}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {teleSlots.map((pts, idx) => {
                        const cid = teleMap[idx] || '';
                        const c = cid ? countryById.get(cid) : null;
                        const isFocused = activeTeleSlotIdx === idx;
                        return (
                          <div
                            key={idx}
                            onClick={() => setActiveTeleSlotIdx(idx)}
                            className={`flex items-center gap-2.5 p-2 rounded-xl border cursor-pointer transition-all ${
                              isFocused
                                ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25 bg-[var(--accent-soft)]'
                                : c
                                  ? 'border-[var(--border-strong)] bg-[var(--surface)]'
                                  : 'border-dashed border-[var(--border-strong)] bg-[var(--surface-muted)]'
                            }`}
                          >
                            <div className="w-10 h-9 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] font-tabular text-sm font-black flex items-center justify-center shrink-0">
                              {pts}
                            </div>
                            {c ? (
                              <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <CountryFlag code={c.code} size="sm" />
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[var(--ink)] truncate">
                                      {c.nameUk}
                                    </div>
                                    <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                      {c.artist}
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAssignTeleFixed(idx, '');
                                    setActiveTeleSlotIdx(idx);
                                  }}
                                  className="p-1 rounded-lg text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer shrink-0"
                                  aria-label="Прибрати"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-[var(--ink-muted)]">
                                Оберіть країну праворуч...
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                      {confirmClearTele ? (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-1.5 text-xs">
                          <span className="font-semibold text-[var(--danger)]">
                            Точно видалити всі оцінки?
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setTeleMap({});
                              setActiveTeleSlotIdx(0);
                              setConfirmClearTele(false);
                            }}
                            className="font-bold text-[var(--danger)] hover:underline cursor-pointer"
                          >
                            Так
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmClearTele(false)}
                            className="font-medium text-[var(--ink-secondary)] hover:underline cursor-pointer"
                          >
                            Скасувати
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={teleSlotByCountry.size === 0}
                          onClick={() => setConfirmClearTele(true)}
                          className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer disabled:opacity-40"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Очистити</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={!teleReady || teleBusy}
                        onClick={handleSubmitTele}
                        className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{teleBusy ? 'Збереження...' : 'Надіслати голос'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Country Grid for Fixed Tele */}
                  <div className="lg:col-span-7 min-card p-4 sm:p-5 space-y-4">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={teleSearch}
                        onChange={(e) => setTeleSearch(e.target.value)}
                        placeholder="Пошук країни чи артиста..."
                        className="min-input w-full pl-8 pr-3 py-2 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {filteredTeleEligible.map((c) => {
                        const slotInfo = teleSlotByCountry.get(c.id);
                        const isJuryTop = blockTeleTopActive && juryTopCountryIds.has(c.id);
                        const activeSlotVal = teleSlots[activeTeleSlotIdx];
                        const blockedForActiveTop =
                          isJuryTop && activeSlotVal !== undefined && activeSlotVal === maxTeleSlotPts && (!slotInfo || slotInfo.pts !== maxTeleSlotPts);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleClickTeleFixedCountry(c.id)}
                            className={`text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-pointer ${
                              slotInfo
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                : blockedForActiveTop
                                  ? 'border-[var(--warn)]/40 bg-[var(--surface-muted)] opacity-75 hover:opacity-100'
                                  : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--accent)] hover:bg-[var(--surface)]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CountryFlag code={c.code} size="md" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[var(--ink)] truncate">
                                  {c.nameUk}
                                </div>
                                <div className="text-[11px] text-[var(--ink-secondary)] truncate">
                                  {c.artist} · «{c.songTitle}»
                                </div>
                                {isJuryTop && (
                                  <div className="text-[10px] font-semibold text-[var(--warn)] truncate mt-0.5">
                                    Макс. у журі · без {maxTeleSlotPts} б.
                                  </div>
                                )}
                              </div>
                            </div>
                            {slotInfo ? (
                              <span className="font-tabular text-xs font-black px-2 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-ink)] shrink-0">
                                {slotInfo.pts}
                              </span>
                            ) : blockedForActiveTop ? (
                              <span className="font-tabular text-[10px] font-bold text-[var(--warn)] shrink-0">
                                Блок {maxTeleSlotPts}
                              </span>
                            ) : (
                              activeSlotVal !== undefined && (
                                <span className="font-tabular text-[11px] font-semibold text-[var(--ink-muted)] shrink-0">
                                  +{activeSlotVal}
                                </span>
                              )
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                /* Flexible Televote Mode */
                <div className="min-card p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
                    <div className="space-y-1">
                      <div className="font-display text-base font-bold text-[var(--ink)]">
                        Розподіліть {config.teleTotalPoints} балів між {teleRequiredCount} країнами
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] font-tabular flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span>
                          Обрано країн: <strong>{flexEntries.length}</strong>/{teleRequiredCount} ·
                          Витрачено: <strong>{flexSum}</strong>/{config.teleTotalPoints} · Залишилось:{' '}
                          <strong className="text-[var(--accent)]">{flexRemaining}</strong>
                        </span>
                        {!teleRequireCode && teleBlockedLimit > 0 && adminLockedTeleBlocks.length < teleBlockedLimit && (
                          <button
                            type="button"
                            onClick={() => setTeleBlockedConfirmed(false)}
                            className="font-sans font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            Змінити заборонені
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={teleSearch}
                        onChange={(e) => setTeleSearch(e.target.value)}
                        placeholder="Пошук країни..."
                        className="min-input w-full pl-8 pr-3 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent)] transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round((flexSum / Math.max(1, config.teleTotalPoints)) * 100)
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredTeleEligible.map((c) => {
                      const val = teleFlex[c.id] || 0;
                      const isJuryTop = blockTeleTopActive && juryTopCountryIds.has(c.id);
                      const isViolatingFlexTop =
                        isJuryTop && val > 0 && val === maxFlexVal && flexEntries.length > 1;
                      return (
                        <div
                          key={c.id}
                          className={`p-3 rounded-xl border space-y-2.5 transition-colors ${
                            isViolatingFlexTop
                              ? 'border-[var(--warn)] bg-[var(--warn)]/10'
                              : val > 0
                                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                                : 'border-[var(--border)] bg-[var(--surface-muted)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CountryFlag code={c.code} size="md" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[var(--ink)] truncate">
                                {c.nameUk}
                              </div>
                              <div className="text-[11px] text-[var(--ink-muted)] truncate">
                                {c.artist}
                              </div>
                              {isJuryTop && (
                                <div className="text-[10px] font-semibold text-[var(--warn)] truncate">
                                  {isViolatingFlexTop
                                    ? `Зараз макс. бал (${val}) — зменшіть`
                                    : 'Макс. у журі · не може бути найвищим'}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleAdjustFlex(c.id, val - 1)}
                                disabled={val <= 0}
                                className="w-7 h-7 rounded-lg border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--ink)] cursor-pointer disabled:opacity-40"
                                aria-label="Зменшити на 1"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min={0}
                                max={config.teleTotalPoints}
                                value={val || ''}
                                onChange={(e) =>
                                  handleAdjustFlex(c.id, Number(e.target.value) || 0)
                                }
                                placeholder="0"
                                className="min-input font-tabular w-14 h-7 px-1 text-xs text-center font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => handleAdjustFlex(c.id, val + 1)}
                                disabled={flexRemaining <= 0}
                                className="w-7 h-7 rounded-lg border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center text-[var(--ink)] cursor-pointer disabled:opacity-40"
                                aria-label="Збільшити на 1"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>

                            <div className="flex items-center gap-1 text-[11px] font-tabular">
                              {[5, 10].map((step) => (
                                <button
                                  key={step}
                                  type="button"
                                  disabled={flexRemaining <= 0}
                                  onClick={() => handleAdjustFlex(c.id, val + step)}
                                  className="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--accent)] hover:text-[var(--ink)] cursor-pointer disabled:opacity-40"
                                >
                                  +{step}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
                    {confirmClearTele ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-1.5 text-xs">
                        <span className="font-semibold text-[var(--danger)]">
                          Точно видалити всі оцінки?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setTeleFlex({});
                            setConfirmClearTele(false);
                          }}
                          className="font-bold text-[var(--danger)] hover:underline cursor-pointer"
                        >
                          Так
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearTele(false)}
                          className="font-medium text-[var(--ink-secondary)] hover:underline cursor-pointer"
                        >
                          Скасувати
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={flexEntries.length === 0}
                        onClick={() => setConfirmClearTele(true)}
                        className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cursor-pointer disabled:opacity-40"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Скинути</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!teleReady || teleBusy}
                      onClick={handleSubmitTele}
                      className="min-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{teleBusy ? 'Збереження...' : 'Надіслати телеголос'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
            </>
          )}
        </div>
      )}

      {passportModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={() => setPassportModal(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Персональна картка PNG"
          >
            <div
              className="w-full max-w-4xl max-h-[90dvh] overflow-y-auto overscroll-contain relative rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPassportModal(null)}
                className="sv-glass-matte absolute top-3 right-3 z-10 p-2 rounded-xl text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer"
                aria-label="Закрити"
              >
                <X className="w-4 h-4" />
              </button>
              <PassportCardPanel
                initialTemplate={passportModal.template}
                initialCountryId={passportModal.countryId}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
