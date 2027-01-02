import { FormEvent, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Pencil,
  Save,
  Search,
  Send,
  Share2,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { computeUserAwards } from '../../lib/contestAwards';
import { adminUpdateUserRole, updateOwnProfile } from '../../lib/firestoreService';
import { copyShareLink } from '../../lib/shareLinks';
import {
  AppUserRole,
  computeFirestoreLeaderboard,
  formatTimestamp,
  UserPublicProfile,
} from '../../lib/firestoreTypes';
import { COUNTRY_LOOKUP, resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';

interface ProfilesViewProps {
  initialSelectedUid?: string | null;
  onClearSelected?: () => void;
  onBack?: () => void;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

const ROLE_LABELS: Record<AppUserRole, string> = {
  admin: 'Адміністратор',
  curator: 'Куратор',
  jury: 'Журі',
  participant: 'Учасник',
};

const ROLE_TONES: Record<AppUserRole, string> = {
  admin: 'text-[var(--danger)]',
  curator: 'text-[var(--ok)]',
  jury: 'text-[var(--accent)]',
  participant: 'text-[var(--ink-muted)]',
};

function sanitizeTelegramHandle(raw?: string): string {
  const clean = (raw || '').trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '');
  return /^[a-zA-Z0-9_]{3,32}$/.test(clean) ? clean : '';
}

export function ProfilesView({
  initialSelectedUid,
  onClearSelected,
  onBack,
  onSignIn,
  notify,
}: ProfilesViewProps) {
  const {
    user,
    profile,
    isAdmin,
    config,
    countries,
    juryVotes,
    teleVotes,
    predictions,
    archives,
    directoryUsers,
  } = useFirebase();
  const { leaderboard } = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | AppUserRole>('all');
  const [selectedUser, setSelectedUser] = useState<UserPublicProfile | null>(null);
  const [editingOwn, setEditingOwn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingAssigned, setUpdatingAssigned] = useState(false);

  const [form, setForm] = useState({
    displayName: '',
    nickname: '',
    bio: '',
    favoriteCountryCode: '',
    telegramHandle: '',
  });

  useEffect(() => {
    if (!profile) return;
    setForm({
      displayName: profile.displayName || '',
      nickname: profile.nickname || '',
      bio: profile.bio || '',
      favoriteCountryCode: profile.favoriteCountryCode || '',
      telegramHandle: profile.telegramHandle || '',
    });
  }, [profile]);

  useEffect(() => {
    if (!initialSelectedUid || directoryUsers.length === 0) return;
    const match = directoryUsers.find((u) => u.uid === initialSelectedUid);
    if (match) {
      setSelectedUser(match);
      onClearSelected?.();
    }
  }, [initialSelectedUid, directoryUsers, onClearSelected]);

  useEffect(() => {
    if (!selectedUser) return;
    const latest = directoryUsers.find((u) => u.uid === selectedUser.uid);
    if (latest && latest !== selectedUser) {
      setSelectedUser(latest);
    }
  }, [directoryUsers, selectedUser]);

  const handleUpdateAssignedCountries = async (target: UserPublicProfile, nextIds: string[]) => {
    if (!isAdmin || updatingAssigned) return;
    setUpdatingAssigned(true);
    try {
      await adminUpdateUserRole(target.uid, {
        role: target.role,
        assignedCountryIds: nextIds,
        blockedCountryIds: target.blockedCountryIds || [],
        active: target.active !== false,
        notes: target.notes || '',
      });
      setSelectedUser((prev) =>
        prev && prev.uid === target.uid ? { ...prev, assignedCountryIds: nextIds } : prev
      );
      notify('success', 'Оновлено', 'Список закріплених країн у профілі оновлено.');
    } catch (err) {
      notify(
        'error',
        'Помилка',
        err instanceof Error ? err.message : 'Не вдалося оновити країни профілю.'
      );
    } finally {
      setUpdatingAssigned(false);
    }
  };

  useEffect(() => {
    if (!selectedUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedUser(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedUser]);

  const sortedCountryOptions = useMemo(
    () => [...COUNTRY_LOOKUP].sort((a, b) => a.uk.localeCompare(b.uk, 'uk')),
    []
  );

  const countryById = useMemo(() => {
    const map = new Map(countries.map((c) => [c.id, c]));
    return map;
  }, [countries]);

  const votedCountryIds = useMemo(
    () => new Set(juryVotes.map((v) => v.fromCountryId)),
    [juryVotes]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return directoryUsers.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      const assignedNames = (u.assignedCountryIds || [])
        .map((id) => {
          const c = countryById.get(id);
          return c ? `${c.code} ${c.nameUk} ${c.nameEn}` : id;
        })
        .join(' ');
      const hay = `${u.displayName} ${u.nickname} ${u.bio || ''} ${u.telegramHandle || ''} ${u.favoriteCountryCode || ''} ${assignedNames}`.toLowerCase();
      return hay.includes(q);
    });
  }, [directoryUsers, roleFilter, search, countryById]);

  const roleCounts = useMemo(() => {
    const counts: Record<'all' | AppUserRole, number> = {
      all: directoryUsers.length,
      admin: 0,
      curator: 0,
      jury: 0,
      participant: 0,
    };
    for (const u of directoryUsers) {
      counts[u.role] = (counts[u.role] || 0) + 1;
    }
    return counts;
  }, [directoryUsers]);

  const handleSaveOwn = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.displayName.trim() || !form.nickname.trim()) {
      notify('validation', 'Заповніть поля', 'Ім’я та нікнейм не можуть бути порожніми.');
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile(user.uid, form);
      setEditingOwn(false);
      notify('success', 'Профіль оновлено', 'Ваші публічні дані збережено в каталозі учасників.');
    } catch (err) {
      notify(
        'error',
        'Помилка збереження',
        err instanceof Error ? err.message : 'Не вдалося оновити профіль.'
      );
    } finally {
      setSaving(false);
    }
  };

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
          <Users className="w-8 h-8 text-[var(--accent)] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Профілі людей</h1>
          <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
            Увійдіть через Google, щоб переглядати каталог учасників, кураторів і журі та заповнити власний профіль.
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

  const favResolved = profile?.favoriteCountryCode
    ? resolveCountryEntry({ code: profile.favoriteCountryCode })
    : null;

  return (
    <div className="space-y-6 pb-16">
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
              Профілі людей
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              Учасники, куратори та журі спільноти STAR VISION ({directoryUsers.length}).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEditingOwn((v) => !v)}
          className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>{editingOwn ? 'Закрити редактор' : 'Редагувати мій профіль'}</span>
        </button>
      </div>

      {/* Own Profile Summary / Editor */}
      {profile && (
        <section className="min-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-2xl object-cover border border-[var(--border-strong)] shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[var(--accent)] text-[var(--accent-ink)] text-xl font-bold flex items-center justify-center shrink-0">
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-bold text-[var(--ink)] truncate">
                    {profile.displayName}
                  </span>
                  <span className={`text-xs font-semibold ${ROLE_TONES[profile.role]}`}>
                    · {ROLE_LABELS[profile.role]}
                  </span>
                </div>
                <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span>@{profile.nickname}</span>
                  {favResolved && favResolved.code !== 'XX' && (
                    <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                      <span>·</span>
                      <CountryFlag code={favResolved.code} size="sm" />
                      <span>Улюблена: {favResolved.uk}</span>
                    </span>
                  )}
                  {sanitizeTelegramHandle(profile.telegramHandle) && (
                    <span>· @{sanitizeTelegramHandle(profile.telegramHandle)}</span>
                  )}
                </div>
                {profile.bio && (
                  <p className="text-xs sm:text-sm text-[var(--ink-secondary)] pt-1 max-w-2xl">
                    {profile.bio}
                  </p>
                )}
              </div>
            </div>

            {profile.assignedCountryIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {profile.assignedCountryIds.map((cid) => {
                  const c = countryById.get(cid);
                  return (
                    <span
                      key={cid}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--ink)]"
                    >
                      <CountryFlag code={c?.code || cid.toUpperCase()} size="sm" />
                      <span>{c?.nameUk || cid.toUpperCase()}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {editingOwn && (
            <form
              onSubmit={handleSaveOwn}
              className="pt-5 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs"
            >
              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Відображуване ім’я *</span>
                <input
                  type="text"
                  value={form.displayName}
                  onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                  maxLength={80}
                  required
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Нікнейм *</span>
                <input
                  type="text"
                  value={form.nickname}
                  onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                  maxLength={50}
                  required
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">Улюблена країна</span>
                <select
                  value={form.favoriteCountryCode}
                  onChange={(e) => setForm({ ...form, favoriteCountryCode: e.target.value })}
                  className="min-input w-full px-3 py-2 text-sm"
                >
                  <option value="">Не вказано</option>
                  {sortedCountryOptions.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.uk}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Telegram (username без @)
                </span>
                <input
                  type="text"
                  value={form.telegramHandle}
                  onChange={(e) => setForm({ ...form, telegramHandle: e.target.value })}
                  placeholder="username"
                  maxLength={64}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-[var(--ink-secondary)]">
                  Про себе ({form.bio.length}/300)
                </span>
                <textarea
                  rows={3}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  placeholder="Розкажіть про ваші музичні вподобання, роль у конкурсі чи улюблені сезони..."
                  maxLength={300}
                  className="min-input w-full px-3 py-2 text-sm"
                />
              </label>

              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingOwn(false)}
                  className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                >
                  Скасувати
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Збереження...' : 'Зберегти профіль'}</span>
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Search & Role Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: `Усі (${roleCounts.all})` },
              { id: 'admin', label: `Адмін (${roleCounts.admin})` },
              { id: 'curator', label: `Куратори (${roleCounts.curator})` },
              { id: 'jury', label: `Журі (${roleCounts.jury})` },
              { id: 'participant', label: `Учасники (${roleCounts.participant})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRoleFilter(f.id)}
              className={`px-3.5 py-2 text-xs rounded-xl cursor-pointer transition-colors ${
                roleFilter === f.id ? 'min-btn-primary' : 'min-btn-secondary'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук за ім’ям, ніком або країною..."
            className="min-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Directory Grid */}
      {filteredUsers.length === 0 ? (
        <div className="min-card p-10 text-center text-sm text-[var(--ink-muted)]">
          За вашим запитом профілів не знайдено.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUsers.map((u, idx) => {
            const fav = u.favoriteCountryCode
              ? resolveCountryEntry({ code: u.favoriteCountryCode })
              : null;
            const tg = sanitizeTelegramHandle(u.telegramHandle);
            return (
              <ScrollReveal key={u.uid} delayMs={Math.min(idx * 35, 180)}>
                <button
                  type="button"
                  onClick={() => setSelectedUser(u)}
                  className="w-full h-full text-left min-card sv-glass-hover p-5 flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      {u.photoURL ? (
                        <img
                          src={u.photoURL}
                          alt={u.displayName}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-2xl object-cover border border-[var(--border)] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-2xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-bold flex items-center justify-center shrink-0">
                          {u.displayName.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-base font-bold text-[var(--ink)] truncate">
                          {u.displayName}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)] truncate">
                          @{u.nickname} ·{' '}
                          <span className={`font-semibold ${ROLE_TONES[u.role]}`}>
                            {ROLE_LABELS[u.role]}
                          </span>
                          {!u.active && ' · вимк.'}
                        </div>
                      </div>
                    </div>

                    {u.bio ? (
                      <p className="text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                        {u.bio}
                      </p>
                    ) : (
                      <p className="text-xs text-[var(--ink-muted)] italic">
                        Опис профілю ще не додано.
                      </p>
                    )}

                    {(() => {
                      const earned = computeUserAwards(u, {
                        countries,
                        juryVotes,
                        teleVotes,
                        predictions,
                        leaderboard,
                        archives,
                      }).slice(0, 3);
                      if (earned.length === 0) return null;
                      return (
                        <div className="flex flex-wrap gap-1.5">
                          {earned.map((b) => (
                            <span
                              key={b.id}
                              title={b.description}
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                                b.tone === 'gold'
                                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                                  : b.tone === 'ok'
                                    ? 'border-emerald-500/40 bg-emerald-500/15 text-[var(--ok)]'
                                    : b.tone === 'warn'
                                      ? 'border-orange-500/40 bg-orange-500/15 text-[var(--warn)]'
                                      : 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                              }`}
                            >
                              {b.label}
                            </span>
                          ))}
                        </div>
                      );
                    })()}

                    {u.assignedCountryIds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {u.assignedCountryIds.slice(0, 4).map((cid) => {
                          const c = countryById.get(cid);
                          const voted = votedCountryIds.has(cid);
                          return (
                            <span
                              key={cid}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink)]"
                            >
                              <CountryFlag code={c?.code || cid.toUpperCase()} size="sm" />
                              <span>{c?.code || cid.toUpperCase()}</span>
                              {voted && <CheckCircle2 className="w-3 h-3 text-[var(--ok)]" />}
                            </span>
                          );
                        })}
                        {u.assignedCountryIds.length > 4 && (
                          <span className="text-[11px] font-tabular text-[var(--ink-muted)] self-center">
                            +{u.assignedCountryIds.length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                    <div className="flex items-center gap-2 min-w-0 truncate">
                      {fav && fav.code !== 'XX' && (
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <CountryFlag code={fav.code} size="sm" />
                          <span>{fav.uk}</span>
                        </span>
                      )}
                      {tg && <span className="truncate">@{tg}</span>}
                    </div>
                    <span className="font-tabular shrink-0">{formatTimestamp(u.joinedAt)}</span>
                  </div>
                </button>
              </ScrollReveal>
            );
          })}
        </div>
      )}

      {/* Member Detail Modal */}
      {selectedUser &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[110] bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedUser(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`Профіль ${selectedUser.displayName}`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="sv-modal-card w-full max-w-lg max-h-[90vh] overflow-y-auto min-scroll p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {selectedUser.photoURL ? (
                    <img
                      src={selectedUser.photoURL}
                      alt={selectedUser.displayName}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-2xl object-cover border border-[var(--border-strong)] shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-2xl bg-[var(--accent)] text-[var(--accent-ink)] text-xl font-bold flex items-center justify-center shrink-0">
                      {selectedUser.displayName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-bold text-[var(--ink)] truncate">
                      {selectedUser.displayName}
                    </h2>
                    <div className="text-xs text-[var(--ink-muted)] flex flex-wrap items-center gap-1.5">
                      <span>@{selectedUser.nickname}</span>
                      <span>·</span>
                      <span className={`font-semibold ${ROLE_TONES[selectedUser.role]}`}>
                        {ROLE_LABELS[selectedUser.role]}
                      </span>
                      {!selectedUser.active && <span>· Вимкнений акаунт</span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      copyShareLink(
                        { profile: selectedUser.uid },
                        selectedUser.displayName,
                        notify
                      )
                    }
                    className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer"
                    title="Скопіювати пряме посилання на профіль"
                    aria-label="Поділитися профілем"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedUser(null)}
                    className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    aria-label="Закрити"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {selectedUser.bio && (
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[var(--ink-muted)]">Про учасника</div>
                  <p className="text-sm text-[var(--ink)] whitespace-pre-line leading-relaxed">
                    {selectedUser.bio}
                  </p>
                </div>
              )}

              {(() => {
                const earned = computeUserAwards(selectedUser, {
                  countries,
                  juryVotes,
                  teleVotes,
                  predictions,
                  leaderboard,
                  archives,
                });
                if (earned.length === 0) return null;
                return (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[var(--ink-muted)]">
                      Бейджі та досягнення ({earned.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {earned.map((b) => (
                        <div
                          key={b.id}
                          className={`rounded-xl border px-3 py-1.5 text-xs ${
                            b.tone === 'gold'
                              ? 'border-amber-500/40 bg-amber-500/12'
                              : b.tone === 'ok'
                                ? 'border-emerald-500/40 bg-emerald-500/10'
                                : b.tone === 'warn'
                                  ? 'border-orange-500/40 bg-orange-500/10'
                                  : 'border-[var(--accent)]/40 bg-[var(--accent-soft)]'
                          }`}
                        >
                          <div className="font-bold text-[var(--ink)]">{b.label}</div>
                          <div className="text-[10px] text-[var(--ink-muted)]">{b.description}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 space-y-1">
                  <div className="text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>На платформі з</span>
                  </div>
                  <div className="font-tabular font-semibold text-[var(--ink)]">
                    {formatTimestamp(selectedUser.joinedAt)}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 space-y-1">
                  <div className="text-[var(--ink-muted)]">Улюблена країна</div>
                  {(() => {
                    const fav = selectedUser.favoriteCountryCode
                      ? resolveCountryEntry({ code: selectedUser.favoriteCountryCode })
                      : null;
                    if (!fav || fav.code === 'XX') {
                      return <div className="text-[var(--ink-muted)]">Не вказано</div>;
                    }
                    return (
                      <div className="flex items-center gap-2 font-semibold text-[var(--ink)]">
                        <CountryFlag code={fav.code} size="sm" />
                        <span>{fav.uk}</span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {sanitizeTelegramHandle(selectedUser.telegramHandle) && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-[var(--ink)]">
                    <Send className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span className="font-semibold">
                      @{sanitizeTelegramHandle(selectedUser.telegramHandle)}
                    </span>
                  </div>
                  <a
                    href={`https://t.me/${sanitizeTelegramHandle(selectedUser.telegramHandle)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--accent)] font-semibold hover:underline"
                  >
                    <span>Відкрити Telegram</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              <div className="space-y-2">
                {(() => {
                  const outdatedIds = selectedUser.assignedCountryIds.filter(
                    (cid) => !countryById.has(cid)
                  );
                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-[var(--ink-muted)]">
                          Закріплені країни ({selectedUser.assignedCountryIds.length})
                        </div>
                        {isAdmin && outdatedIds.length > 0 && (
                          <button
                            type="button"
                            disabled={updatingAssigned}
                            onClick={() =>
                              handleUpdateAssignedCountries(
                                selectedUser,
                                selectedUser.assignedCountryIds.filter((cid) =>
                                  countryById.has(cid)
                                )
                              )
                            }
                            className="text-[11px] font-semibold text-[var(--danger)] hover:underline cursor-pointer disabled:opacity-50"
                          >
                            Прибрати застарілі ({outdatedIds.length})
                          </button>
                        )}
                      </div>
                      {selectedUser.assignedCountryIds.length === 0 ? (
                        <p className="text-xs text-[var(--ink-muted)]">
                          Поки немає закріплених країн у поточному сезоні.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {selectedUser.assignedCountryIds.map((cid) => {
                            const c = countryById.get(cid);
                            const voted = votedCountryIds.has(cid);
                            return (
                              <div
                                key={cid}
                                className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs ${
                                  c
                                    ? 'border-[var(--border)] bg-[var(--surface-muted)]'
                                    : 'border-[var(--danger-border)] bg-[var(--danger-bg)]'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <CountryFlag code={c?.code || cid.toUpperCase()} size="sm" />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-[var(--ink)] truncate">
                                      {c?.nameUk || cid.toUpperCase()}
                                    </div>
                                    {c ? (
                                      <div className="text-[var(--ink-muted)] truncate">
                                        {c.artist} · «{c.songTitle}»
                                      </div>
                                    ) : (
                                      <div className="text-[11px] font-semibold text-[var(--danger)]">
                                        Стара або видалена країна
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {c && (
                                    <span
                                      className={`font-semibold ${
                                        voted ? 'text-[var(--ok)]' : 'text-[var(--ink-muted)]'
                                      }`}
                                    >
                                      {voted ? 'Журі подано' : 'Очікується'}
                                    </span>
                                  )}
                                  {isAdmin && (
                                    <button
                                      type="button"
                                      disabled={updatingAssigned}
                                      onClick={() =>
                                        handleUpdateAssignedCountries(
                                          selectedUser,
                                          selectedUser.assignedCountryIds.filter(
                                            (id) => id !== cid
                                          )
                                        )
                                      }
                                      className="p-1 rounded-lg border border-[var(--danger-border)] bg-[var(--surface)] text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer disabled:opacity-50"
                                      title="Видалити цю країну з профілю"
                                      aria-label={`Видалити ${c?.nameUk || cid} з профілю`}
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {isAdmin && selectedUser.notes && (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 text-xs space-y-1">
                  <div className="font-semibold text-[var(--ink-muted)] flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Нотатка адміністратора</span>
                  </div>
                  <p className="text-[var(--ink)]">{selectedUser.notes}</p>
                </div>
              )}

              <div className="pt-3 border-t border-[var(--border)] flex justify-end gap-2">
                {selectedUser.uid === user.uid && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUser(null);
                      setEditingOwn(true);
                    }}
                    className="min-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Редагувати профіль</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="min-btn-secondary px-4 py-2 text-xs cursor-pointer"
                >
                  Закрити
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
