import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Layers,
  Lock,
  Plus,
  Radio,
  RotateCcw,
  Save,
  Trash2,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  deleteContestStage,
  reorderContestStages,
  resetStageVotes,
  saveContestStage,
  setActiveContestStage,
  subscribeToStageVotes,
  toggleStageJuryBallotLock,
} from '../../lib/firestoreService';
import {
  computeFirestoreLeaderboard,
  ContestStage,
  ContestStageKind,
  FirestoreJuryStatus,
  FirestoreJuryVote,
  FirestoreTeleVote,
} from '../../lib/firestoreTypes';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ConfirmActionModal } from './ConfirmActionModal';

interface AdminStagesTabProps {
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const STAGE_KIND_LABELS: Record<ContestStageKind, string> = {
  semifinal: 'Півфінал',
  second_chance: 'Другий шанс',
  golden: 'Золотий тур',
  final: 'Фінал',
  custom: 'Власний етап',
};

interface StageDraft {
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
}

function makeEmptyDraft(order: number, preset?: { title: string; kind: ContestStageKind; qualifiers: number }): StageDraft {
  return {
    title: preset?.title ?? '',
    kind: preset?.kind ?? 'custom',
    order,
    enabled: true,
    participantCountryIds: [],
    voterCountryIds: [],
    qualifiersCount: preset?.qualifiers ?? 10,
    allowJury: true,
    allowTele: true,
    juryOpen: true,
    teleOpen: true,
    resultsPublic: false,
  };
}

export function AdminStagesTab({ notify }: AdminStagesTabProps) {
  const {
    stages,
    activeStage,
    activeStageJuryVotes,
    activeStageTeleVotes,
    activeStageJuryStatuses,
    countries,
    config,
    isStaff,
    isAdmin,
  } = useFirebase();

  const [draft, setDraft] = useState<StageDraft | null>(null);
  const [busy, setBusy] = useState(false);

  // Stage inspection (single stage subscribed on demand when not already activeStage)
  const [inspectedStageId, setInspectedStageId] = useState<string>('');
  const [otherJuryVotes, setOtherJuryVotes] = useState<FirestoreJuryVote[]>([]);
  const [otherTeleVotes, setOtherTeleVotes] = useState<FirestoreTeleVote[]>([]);
  const [otherJuryStatuses, setOtherJuryStatuses] = useState<Record<string, FirestoreJuryStatus>>({});
  const [advanceTargetId, setAdvanceTargetId] = useState<string>('');

  const [confirmDeleteStage, setConfirmDeleteStage] = useState<ContestStage | null>(null);
  const [confirmResetStage, setConfirmResetStage] = useState<{
    stage: ContestStage;
    scope: 'jury' | 'tele' | 'both';
  } | null>(null);

  useEffect(() => {
    if (stages.length === 0) {
      setInspectedStageId('');
      return;
    }
    if (!inspectedStageId || !stages.some((s) => s.id === inspectedStageId)) {
      setInspectedStageId(activeStage?.id || stages[0].id);
    }
  }, [stages, activeStage?.id, inspectedStageId]);

  const inspectedStage = useMemo(
    () => stages.find((s) => s.id === inspectedStageId) ?? null,
    [stages, inspectedStageId]
  );

  const isInspectingActiveStage = Boolean(inspectedStage && activeStage?.id === inspectedStage.id);
  const inspectedId = inspectedStage?.id ?? '';
  const inspectedResultsPublic = Boolean(inspectedStage?.resultsPublic);

  useEffect(() => {
    if (!inspectedId || isInspectingActiveStage) {
      setOtherJuryVotes([]);
      setOtherTeleVotes([]);
      setOtherJuryStatuses({});
      return;
    }
    return subscribeToStageVotes(
      { id: inspectedId, resultsPublic: inspectedResultsPublic },
      { isStaff, isAdmin },
      {
        onJuryVotes: setOtherJuryVotes,
        onTeleVotes: setOtherTeleVotes,
        onJuryStatuses: setOtherJuryStatuses,
      }
    );
  }, [inspectedId, inspectedResultsPublic, isInspectingActiveStage, isStaff, isAdmin]);

  const inspectedJuryVotes = isInspectingActiveStage ? activeStageJuryVotes : otherJuryVotes;
  const inspectedTeleVotes = isInspectingActiveStage ? activeStageTeleVotes : otherTeleVotes;
  const inspectedJuryStatuses = isInspectingActiveStage ? activeStageJuryStatuses : otherJuryStatuses;

  const otherStageTargets = useMemo(
    () => stages.filter((s) => s.id !== inspectedStageId),
    [stages, inspectedStageId]
  );

  useEffect(() => {
    if (otherStageTargets.length === 0) {
      setAdvanceTargetId('');
      return;
    }
    if (!advanceTargetId || !otherStageTargets.some((s) => s.id === advanceTargetId)) {
      const preferred =
        otherStageTargets.find((s) => s.kind === 'final') ||
        otherStageTargets[otherStageTargets.length - 1];
      setAdvanceTargetId(preferred.id);
    }
  }, [otherStageTargets, advanceTargetId]);

  const inspectedParticipants = useMemo(() => {
    if (!inspectedStage) return [];
    const set = new Set(inspectedStage.participantCountryIds);
    return countries.filter((c) => set.has(c.id));
  }, [inspectedStage, countries]);

  const inspectedVoters = useMemo(() => {
    if (!inspectedStage) return [];
    const set = new Set(inspectedStage.voterCountryIds);
    return countries.filter((c) => set.has(c.id));
  }, [inspectedStage, countries]);

  const inspectedBoard = useMemo(
    () =>
      computeFirestoreLeaderboard(
        inspectedParticipants,
        inspectedJuryVotes,
        inspectedTeleVotes,
        config.juryPoints
      ),
    [inspectedParticipants, inspectedJuryVotes, inspectedTeleVotes, config.juryPoints]
  );

  // Set of country IDs already assigned as participants in OTHER stages (helps split SF1/SF2 fast)
  const countriesInOtherStages = useMemo(() => {
    const used = new Set<string>();
    stages.forEach((s) => {
      if (s.id !== draft?.id) {
        s.participantCountryIds.forEach((cid) => used.add(cid));
      }
    });
    return used;
  }, [stages, draft?.id]);

  const openPresetDraft = (title: string, kind: ContestStageKind, qualifiers: number) => {
    setDraft(makeEmptyDraft(stages.length, { title, kind, qualifiers }));
  };

  const openEditDraft = (stage: ContestStage) => {
    setDraft({
      id: stage.id,
      title: stage.title,
      kind: stage.kind,
      order: stage.order,
      enabled: stage.enabled,
      participantCountryIds: [...stage.participantCountryIds],
      voterCountryIds: [...stage.voterCountryIds],
      qualifiersCount: stage.qualifiersCount,
      allowJury: stage.allowJury,
      allowTele: stage.allowTele,
      juryOpen: stage.juryOpen,
      teleOpen: stage.teleOpen,
      resultsPublic: stage.resultsPublic,
    });
  };

  const handleSaveDraft = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) {
      notify('validation', 'Вкажіть назву', 'Введіть назву етапу (напр., Півфінал 1 або Золотий тур).');
      return;
    }
    setBusy(true);
    try {
      const savedId = await saveContestStage(draft);
      notify('success', 'Етап збережено', `Етап «${draft.title.trim()}» оновлено в базі даних.`);
      setInspectedStageId(savedId);
      setDraft(null);
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Не вдалося зберегти етап.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSetActive = async (stageId: string) => {
    setBusy(true);
    try {
      await setActiveContestStage(stageId);
      const target = stages.find((s) => s.id === stageId);
      notify(
        'success',
        stageId ? 'Етап активовано' : 'Звичайний режим',
        stageId
          ? `Зараз на сайті активний етап «${target?.title || stageId}».`
          : 'Конкурс переведено у звичайний єдиний раунд без етапів.'
      );
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося змінити активний етап.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleEnabled = async (stage: ContestStage) => {
    setBusy(true);
    try {
      const nextEnabled = !stage.enabled;
      await saveContestStage({
        ...stage,
        enabled: nextEnabled,
      });
      if (!nextEnabled && activeStage?.id === stage.id) {
        await setActiveContestStage('');
      }
      notify(
        'success',
        nextEnabled ? 'Етап увімкнено' : 'Етап вимкнено',
        `«${stage.title}» ${nextEnabled ? 'доступний на сайті' : 'приховано з публічного показу'}.`
      );
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося змінити статус етапу.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleMoveStage = async (index: number, dir: -1 | 1) => {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= stages.length) return;
    const reordered = [...stages];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    setBusy(true);
    try {
      await reorderContestStages(reordered.map((s, idx) => ({ id: s.id, order: idx })));
    } catch (err) {
      notify(
        'error',
        'Помилка сортування',
        err instanceof Error ? err.message : 'Не вдалося змінити порядок етапів.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceCountries = async (mode: 'qualifiers' | 'non_qualifiers') => {
    if (!inspectedStage || !advanceTargetId) return;
    const targetStage = stages.find((s) => s.id === advanceTargetId);
    if (!targetStage) return;

    const rows = inspectedBoard.leaderboard;
    const cutoff = Math.max(0, Math.min(rows.length, inspectedStage.qualifiersCount));
    const chosenRows = mode === 'qualifiers' ? rows.slice(0, cutoff) : rows.slice(cutoff);
    if (chosenRows.length === 0) {
      notify('validation', 'Немає країн', 'У вибраній групі немає країн для переведення.');
      return;
    }

    const addedIds = chosenRows.map((r) => r.country.id);
    const mergedParticipants = Array.from(
      new Set([...targetStage.participantCountryIds, ...addedIds])
    );
    const mergedVoters = Array.from(new Set([...targetStage.voterCountryIds, ...addedIds]));

    setBusy(true);
    try {
      await saveContestStage({
        ...targetStage,
        participantCountryIds: mergedParticipants,
        voterCountryIds: mergedVoters,
      });
      notify(
        'success',
        'Країни переведено',
        `До етапу «${targetStage.title}» додано ${addedIds.length} країн.`
      );
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося перевести країни.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Current Broadcast Stage Banner */}
      <div className="min-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              <Radio className="w-3.5 h-3.5" />
              <span>Синхронізація ефіру та етапів</span>
            </div>
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              {activeStage
                ? `Активний етап: ${activeStage.title}`
                : 'Режим: Звичайний єдиний раунд (без етапів)'}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] max-w-2xl leading-relaxed">
              {activeStage
                ? `У голосуванні беруть участь ${activeStage.participantCountryIds.length} країн-учасниць, голосувати можуть ${activeStage.voterCountryIds.length} країн. Усі етапи повністю гнучкі: додавайте півфінали, другий шанс, золотий тур чи фінал у будь-якій комбінації.`
                : 'Наразі сайт працює у стандартному режимі для всіх країн. Створіть і активуйте потрібний етап нижче — голосування та таблиця результатів синхронізуються автоматично.'}
            </p>
          </div>

          {activeStage && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSetActive('')}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              <span>Перейти на єдиний раунд</span>
            </button>
          )}
        </div>

        {/* Flexible Quick-Add Presets */}
        <div className="pt-3 border-t border-[var(--border)] space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Додати етап (необов’язково — формуйте структуру на свій вибір)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openPresetDraft('Півфінал 1', 'semifinal', 10)}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Півфінал 1</span>
            </button>
            <button
              type="button"
              onClick={() => openPresetDraft('Півфінал 2', 'semifinal', 10)}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Півфінал 2</span>
            </button>
            <button
              type="button"
              onClick={() => openPresetDraft('Другий шанс', 'second_chance', 4)}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Другий шанс</span>
            </button>
            <button
              type="button"
              onClick={() => openPresetDraft('Золотий тур', 'golden', 2)}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Золотий тур</span>
            </button>
            <button
              type="button"
              onClick={() => openPresetDraft('Фінал', 'final', 0)}
              className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--accent)]" />
              <span>Фінал</span>
            </button>
            <button
              type="button"
              onClick={() => openPresetDraft('', 'custom', 5)}
              className="min-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Власний етап</span>
            </button>
          </div>
        </div>
      </div>

      {/* Stage Editor Modal / Form */}
      {draft && (
        <form
          onSubmit={handleSaveDraft}
          className="sv-modal-card p-5 sm:p-6 space-y-5 border-2 border-[var(--accent)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <div>
              <h3 className="font-display text-base font-extrabold text-[var(--ink)]">
                {draft.id ? `Редагувати етап: ${draft.title}` : 'Новий етап конкурсу'}
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Оберіть країни-учасниці цього етапу та країни, журі яких голосують у ньому.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              aria-label="Закрити редактор етапу"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-[var(--ink-secondary)]">Назва етапу</label>
              <input
                type="text"
                required
                maxLength={80}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="Наприклад: Півфінал 1, Другий шанс, Золотий тур..."
                className="min-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--ink-secondary)]">Тип етапу</label>
              <select
                value={draft.kind}
                onChange={(e) =>
                  setDraft({ ...draft, kind: e.target.value as ContestStageKind })
                }
                className="min-input w-full px-3 py-2 text-sm"
              >
                <option value="semifinal">Півфінал</option>
                <option value="second_chance">Другий шанс</option>
                <option value="golden">Золотий тур</option>
                <option value="final">Фінал</option>
                <option value="custom">Власний етап</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-[var(--ink-secondary)]">
                Проходить далі (ТОП-N)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={draft.qualifiersCount}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    qualifiersCount: Math.max(0, Math.min(100, Math.floor(Number(e.target.value) || 0))),
                  })
                }
                className="min-input w-full px-3 py-2 text-sm font-tabular"
              />
            </div>
          </div>

          {/* Stage Flags */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            {(
              [
                { key: 'enabled', label: 'Показувати етап' },
                { key: 'allowJury', label: 'Є голосування журі' },
                { key: 'allowTele', label: 'Є телеголосування' },
                { key: 'juryOpen', label: 'Журі відкрито' },
                { key: 'teleOpen', label: 'Теле відкрито' },
                { key: 'resultsPublic', label: 'Результати публічні' },
              ] as const
            ).map((item) => {
              const checked = draft[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setDraft({ ...draft, [item.key]: !checked })}
                  className={`rounded-xl border px-3 py-2.5 text-left font-semibold cursor-pointer transition-colors ${
                    checked
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span>{item.label}</span>
                    <span className="font-tabular text-[11px]">{checked ? 'ТАК' : 'НІ'}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Participant Countries Selector */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[var(--ink)]">
                1. Країни-учасниці цього етапу ({draft.participantCountryIds.length} / {countries.length})
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      participantCountryIds: countries.map((c) => c.id),
                    })
                  }
                  className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                >
                  Обрати всі
                </button>
                <span className="text-[var(--ink-muted)]">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      participantCountryIds: countries
                        .filter((c) => !countriesInOtherStages.has(c.id))
                        .map((c) => c.id),
                    })
                  }
                  className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                >
                  Додати вільні (не з інших етапів)
                </button>
                <span className="text-[var(--ink-muted)]">·</span>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, participantCountryIds: [] })}
                  className="text-[var(--danger)] font-semibold hover:underline cursor-pointer"
                >
                  Очистити
                </button>
              </div>
            </div>

            {countries.length === 0 ? (
              <div className="text-xs text-[var(--ink-muted)]">
                Спочатку додайте країни-учасниці у розділі «Країни та журі».
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {countries.map((c) => {
                  const picked = draft.participantCountryIds.includes(c.id);
                  return (
                    <button
                      key={`part_${c.id}`}
                      type="button"
                      onClick={() =>
                        setDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                participantCountryIds: picked
                                  ? prev.participantCountryIds.filter((id) => id !== c.id)
                                  : [...prev.participantCountryIds, c.id],
                              }
                            : prev
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        picked
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)] border-[var(--accent)]'
                          : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <CountryFlag code={c.code} size="sm" />
                      <span>{c.nameUk}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Voter Countries Selector */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[var(--ink)]">
                  2. Хто голосує у цьому етапі ({draft.voterCountryIds.length} / {countries.length})
                </div>
                <div className="text-[11px] text-[var(--ink-muted)]">
                  Наприклад, учасники цього півфіналу плюс запрошені автофіналісти.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) =>
                      prev ? { ...prev, voterCountryIds: [...prev.participantCountryIds] } : prev
                    )
                  }
                  className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                >
                  Скопіювати з учасників
                </button>
                <span className="text-[var(--ink-muted)]">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      voterCountryIds: countries.map((c) => c.id),
                    })
                  }
                  className="text-[var(--accent)] font-semibold hover:underline cursor-pointer"
                >
                  Усі країни
                </button>
                <span className="text-[var(--ink-muted)]">·</span>
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, voterCountryIds: [] })}
                  className="text-[var(--danger)] font-semibold hover:underline cursor-pointer"
                >
                  Очистити
                </button>
              </div>
            </div>

            {countries.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {countries.map((c) => {
                  const picked = draft.voterCountryIds.includes(c.id);
                  return (
                    <button
                      key={`voter_${c.id}`}
                      type="button"
                      onClick={() =>
                        setDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                voterCountryIds: picked
                                  ? prev.voterCountryIds.filter((id) => id !== c.id)
                                  : [...prev.voterCountryIds, c.id],
                              }
                            : prev
                        )
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        picked
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-[var(--surface)] text-[var(--ink-secondary)] border-[var(--border)] hover:border-emerald-500'
                      }`}
                    >
                      <CountryFlag code={c.code} size="sm" />
                      <span>{c.nameUk}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              disabled={busy}
              onClick={() => setDraft(null)}
              className="min-btn-secondary px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{busy ? 'Збереження...' : 'Зберегти етап'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Stages List */}
      {stages.length === 0 ? (
        <div className="min-card p-8 text-center space-y-2">
          <Layers className="w-8 h-8 text-[var(--accent)] mx-auto" />
          <div className="font-display text-base font-bold text-[var(--ink)]">
            Етапів ще не створено
          </div>
          <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
            Конкурс зараз працює у звичайному режимі. Натисніть одну з кнопок вище, щоб створити півфінал, другий шанс, золотий тур чи фінал.
          </p>
        </div>
      ) : (
        <div className="min-card divide-y divide-[var(--border)] overflow-hidden">
          {stages.map((stage, idx) => {
            const isActive = activeStage?.id === stage.id;
            const isInspected = inspectedStageId === stage.id;
            return (
              <div
                key={stage.id}
                className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                  isActive ? 'bg-[var(--accent-soft)]/50' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-tabular text-xs font-extrabold text-[var(--ink-muted)]">
                      #{idx + 1}
                    </span>
                    <span className="font-display text-base font-extrabold text-[var(--ink)]">
                      {stage.title}
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                      · {STAGE_KIND_LABELS[stage.kind]}
                    </span>
                    {isActive && (
                      <span className="text-[11px] font-extrabold text-[var(--accent)]">
                        · Активний зараз
                      </span>
                    )}
                    {!stage.enabled && (
                      <span className="text-[11px] font-semibold text-[var(--danger)]">
                        · Вимкнено
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--ink-secondary)] font-tabular">
                    <span>Учасників: {stage.participantCountryIds.length}</span>
                    <span>Голосують: {stage.voterCountryIds.length}</span>
                    {stage.qualifiersCount > 0 && <span>Проходять: ТОП-{stage.qualifiersCount}</span>}
                    <span>
                      Журі: {stage.allowJury ? (stage.juryOpen ? 'відкрито' : 'закрито') : 'вимк.'}
                    </span>
                    <span>
                      Теле: {stage.allowTele ? (stage.teleOpen ? 'відкрито' : 'закрито') : 'вимк.'}
                    </span>
                    <span>Результати: {stage.resultsPublic ? 'публічні' : 'приховані'}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy || idx === 0}
                    onClick={() => handleMoveStage(idx, -1)}
                    title="Вгору"
                    className="min-btn-secondary p-2 cursor-pointer disabled:opacity-35"
                    aria-label="Перемістити етап вгору"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy || idx === stages.length - 1}
                    onClick={() => handleMoveStage(idx, 1)}
                    title="Вниз"
                    className="min-btn-secondary p-2 cursor-pointer disabled:opacity-35"
                    aria-label="Перемістити етап вниз"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={busy || !stage.enabled}
                    onClick={() => handleSetActive(isActive ? '' : stage.id)}
                    className={`${
                      isActive ? 'min-btn-primary' : 'min-btn-secondary'
                    } inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer disabled:opacity-40`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isActive ? 'Активний' : 'Активувати'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleEnabled(stage)}
                    className="min-btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    {stage.enabled ? 'Вимкнути' : 'Увімкнути'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setInspectedStageId(stage.id)}
                    className={`${
                      isInspected
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]'
                        : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)]'
                    } rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer`}
                  >
                    Огляд / Відбір
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditDraft(stage)}
                    className="min-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Ред.</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmResetStage({ stage, scope: 'both' })}
                    className="min-btn-secondary p-2 text-[var(--warn)] cursor-pointer"
                    title="Скинути голоси етапу"
                    aria-label={`Скинути голоси етапу ${stage.title}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setConfirmDeleteStage(stage)}
                    className="min-btn-secondary p-2 text-[var(--danger)] cursor-pointer"
                    title="Видалити етап"
                    aria-label={`Видалити етап ${stage.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Inspected Stage Dashboard: Live Standings, Advancement & Jury Locks */}
      {inspectedStage && (
        <div className="min-card p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3.5">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                Деталі етапу · {STAGE_KIND_LABELS[inspectedStage.kind]}
              </div>
              <h3 className="font-display text-lg font-extrabold text-[var(--ink)]">
                {inspectedStage.title}
              </h3>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-tabular">
                Бюлетенів журі: {inspectedJuryVotes.length} / {inspectedVoters.length} · Телеголосів:{' '}
                {inspectedTeleVotes.length}
              </p>
            </div>

            {otherStageTargets.length > 0 && inspectedParticipants.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={advanceTargetId}
                  onChange={(e) => setAdvanceTargetId(e.target.value)}
                  className="min-input px-3 py-1.5 text-xs font-semibold"
                >
                  {otherStageTargets.map((t) => (
                    <option key={t.id} value={t.id}>
                      Куди: {t.title}
                    </option>
                  ))}
                </select>
                {inspectedStage.qualifiersCount > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAdvanceCountries('qualifiers')}
                    className="min-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Перевести ТОП-{inspectedStage.qualifiersCount}</span>
                  </button>
                )}
                {inspectedStage.qualifiersCount > 0 &&
                  inspectedBoard.leaderboard.length > inspectedStage.qualifiersCount && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAdvanceCountries('non_qualifiers')}
                      className="min-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Users className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span>
                        Решту ({inspectedBoard.leaderboard.length - inspectedStage.qualifiersCount}) у другий шанс
                      </span>
                    </button>
                  )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Stage Standings Preview */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-bold text-[var(--ink)]">
                Таблиця етапу ({inspectedBoard.leaderboard.length})
              </div>
              {inspectedBoard.leaderboard.length === 0 ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-xs text-[var(--ink-muted)]">
                  В етап ще не додано країн-учасниць. Натисніть «Ред.», щоб обрати учасників.
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden">
                  {inspectedBoard.leaderboard.map((row) => {
                    const passes =
                      inspectedStage.qualifiersCount > 0 &&
                      row.rank <= inspectedStage.qualifiersCount;
                    return (
                      <div
                        key={row.country.id}
                        className={`px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                          passes ? 'bg-emerald-500/8' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-md font-tabular text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 ${
                              passes
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                            }`}
                          >
                            {row.rank}
                          </span>
                          <CountryFlag code={row.country.code} size="sm" />
                          <span className="font-bold text-[var(--ink)] truncate">
                            {row.country.nameUk}
                          </span>
                          {passes && (
                            <span className="text-[10px] font-bold text-[var(--ok)] shrink-0">
                              Проходить
                            </span>
                          )}
                        </div>
                        <div className="font-tabular shrink-0 flex items-center gap-3">
                          <span className="text-[var(--ink-muted)]">
                            Ж {row.juryPoints} · Г {row.telePoints}
                          </span>
                          <span className="font-extrabold text-[var(--ink)] text-sm w-8 text-right">
                            {row.totalPoints}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Jury Ballots Status & Unlock Controls for this Stage */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-xs font-bold text-[var(--ink)]">
                Бюлетені журі у цьому етапі ({inspectedVoters.length})
              </div>
              {inspectedVoters.length === 0 ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-5 text-xs text-[var(--ink-muted)]">
                  Не вибрано країн, журі яких голосують у цьому етапі.
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--border)] divide-y divide-[var(--border)] overflow-hidden">
                  {inspectedVoters.map((c) => {
                    const ballot = inspectedJuryVotes.find((v) => v.fromCountryId === c.id);
                    const submitted = Boolean(inspectedJuryStatuses[c.id]?.submitted);
                    return (
                      <div
                        key={`st_voter_${c.id}`}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <CountryFlag code={c.code} size="sm" />
                          <span className="font-semibold text-[var(--ink)] truncate">
                            {c.nameUk}
                          </span>
                        </div>
                        {ballot ? (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await toggleStageJuryBallotLock(
                                  inspectedStage.id,
                                  c.id,
                                  !ballot.locked
                                );
                                notify(
                                  'success',
                                  'Статус змінено',
                                  ballot.locked
                                    ? `Бюлетень ${c.nameUk} розблоковано.`
                                    : `Бюлетень ${c.nameUk} заблоковано.`
                                );
                              } catch (err) {
                                notify(
                                  'error',
                                  'Помилка',
                                  err instanceof Error ? err.message : 'Не вдалося оновити статус.'
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1 text-[var(--ok)] font-semibold hover:underline cursor-pointer shrink-0"
                          >
                            {ballot.locked ? (
                              <Lock className="w-3 h-3" />
                            ) : (
                              <Unlock className="w-3 h-3" />
                            )}
                            <span>{ballot.locked ? 'Подано' : 'Розблок.'}</span>
                          </button>
                        ) : submitted ? (
                          <span className="text-[var(--ok)] font-semibold shrink-0">Отримано</span>
                        ) : (
                          <span className="text-[var(--ink-muted)] shrink-0">Очікується</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Stage Confirmation Modal */}
      <ConfirmActionModal
        open={Boolean(confirmDeleteStage)}
        title="Видалити етап конкурсу?"
        description={
          confirmDeleteStage
            ? `Етап «${confirmDeleteStage.title}» та всі подані в ньому голоси журі й глядачів буде остаточно видалено.`
            : ''
        }
        confirmLabel="Так, видалити етап"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmDeleteStage(null)}
        onConfirm={async () => {
          if (!confirmDeleteStage) return;
          setBusy(true);
          try {
            if (activeStage?.id === confirmDeleteStage.id) {
              await setActiveContestStage('');
            }
            await deleteContestStage(confirmDeleteStage.id);
            notify('success', 'Етап видалено', `Етап «${confirmDeleteStage.title}» видалено.`);
            setConfirmDeleteStage(null);
          } catch (err) {
            notify(
              'error',
              'Помилка видалення',
              err instanceof Error ? err.message : 'Не вдалося видалити етап.'
            );
          } finally {
            setBusy(false);
          }
        }}
      />

      {/* Reset Stage Votes Confirmation Modal */}
      <ConfirmActionModal
        open={Boolean(confirmResetStage)}
        title="Очистити голоси етапу?"
        description={
          confirmResetStage
            ? `Усі голоси журі та глядачів в етапі «${confirmResetStage.stage.title}» буде видалено без можливості відновлення.`
            : ''
        }
        confirmLabel="Так, очистити голоси"
        tone="danger"
        busy={busy}
        onCancel={() => setConfirmResetStage(null)}
        onConfirm={async () => {
          if (!confirmResetStage) return;
          setBusy(true);
          try {
            const count = await resetStageVotes(confirmResetStage.stage.id, confirmResetStage.scope);
            notify(
              'success',
              'Голоси очищено',
              `Видалено записів в етапі «${confirmResetStage.stage.title}»: ${count}.`
            );
            setConfirmResetStage(null);
          } catch (err) {
            notify(
              'error',
              'Помилка очищення',
              err instanceof Error ? err.message : 'Не вдалося очистити голоси етапу.'
            );
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
