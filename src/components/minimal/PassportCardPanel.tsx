import { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Download, IdCard } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import {
  downloadPassportPng,
  PassportCardOptions,
  PassportTemplate,
  renderPassportToCanvas,
} from '../../lib/exportPassportPng';

interface PassportCardPanelProps {
  initialTemplate?: PassportTemplate;
  initialCountryId?: string;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Організатор / Адмін',
  curator: 'Куратор делегації',
  jury: 'Офіційне журі',
  participant: 'Учасник / Глядач',
};

export function PassportCardPanel({
  initialTemplate = 'voted',
  initialCountryId,
}: PassportCardPanelProps) {
  const { config, user, profile, countries, juryStatuses, activeTheme } = useFirebase();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const defaultCountryId = useMemo(() => {
    if (initialCountryId) return initialCountryId;
    if (profile?.assignedCountryIds && profile.assignedCountryIds.length > 0) {
      return profile.assignedCountryIds[0];
    }
    if (profile?.favoriteCountryCode) {
      const found = countries.find(
        (c) => c.code.toUpperCase() === profile.favoriteCountryCode?.toUpperCase()
      );
      if (found) return found.id;
    }
    return countries[0]?.id || '';
  }, [initialCountryId, profile?.assignedCountryIds, profile?.favoriteCountryCode, countries]);

  const [template, setTemplate] = useState<PassportTemplate>(initialTemplate);
  const [selectedCountryId, setSelectedCountryId] = useState<string>(defaultCountryId);
  const [displayName, setDisplayName] = useState<string>(
    profile?.displayName || profile?.nickname || user?.displayName || ''
  );
  const [tagline, setTagline] = useState<string>('');
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!selectedCountryId && defaultCountryId) {
      setSelectedCountryId(defaultCountryId);
    }
  }, [defaultCountryId, selectedCountryId]);

  useEffect(() => {
    if (!displayName && (profile?.displayName || user?.displayName)) {
      setDisplayName(profile?.displayName || profile?.nickname || user?.displayName || '');
    }
  }, [displayName, profile?.displayName, profile?.nickname, user?.displayName]);

  const selectedCountry = useMemo(
    () => countries.find((c) => c.id === selectedCountryId) || null,
    [countries, selectedCountryId]
  );

  const ballotSubmitted = useMemo(() => {
    if (!selectedCountry) return false;
    return Boolean(juryStatuses[selectedCountry.id]?.submitted);
  }, [juryStatuses, selectedCountry]);

  const cardOptions = useMemo<PassportCardOptions>(() => {
    const roleKey = profile?.role || 'participant';
    return {
      template,
      contestName: config.contestName || 'STAR VISION',
      contestYear: config.contestYear || '2026',
      hostCity: config.hostCity ? `${config.hostCity}, ${config.hostCountry}`.replace(/,\s*$/, '') : 'Прямий ефір',
      displayName: displayName.trim() || profile?.displayName || user?.displayName || 'Учасник конкурсу',
      roleLabel: ROLE_LABELS[roleKey] || 'Учасник / Глядач',
      countryCode: selectedCountry?.code || config.hostCountryCode || 'SV',
      countryName: selectedCountry?.nameUk || '',
      artist: selectedCountry?.artist || '',
      songTitle: selectedCountry?.songTitle || '',
      ballotSubmitted,
      tagline,
      dateLabel: new Date().toLocaleDateString('uk-UA', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }),
      theme: activeTheme,
    };
  }, [
    template,
    config.contestName,
    config.contestYear,
    config.hostCity,
    config.hostCountry,
    config.hostCountryCode,
    displayName,
    profile?.displayName,
    profile?.role,
    user?.displayName,
    selectedCountry,
    ballotSubmitted,
    tagline,
    activeTheme,
  ]);

  useEffect(() => {
    if (canvasRef.current) {
      renderPassportToCanvas(canvasRef.current, cardOptions);
    }
  }, [cardOptions]);

  const handleDownload = () => {
    downloadPassportPng(cardOptions);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2600);
  };

  return (
    <div className="sv-glass rounded-2xl p-5 sm:p-6 sv-enter">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
              <IdCard className="w-4 h-4" />
              <span>Паспорт делегації та картка голосу</span>
            </div>
            <h3 className="text-lg font-black text-[var(--ink)]">
              Персональна картка PNG (4:5)
            </h3>
            <p className="text-xs text-[var(--ink-secondary)]">
              Збережіть бейдж для сторіз або чату — «Мій голос зараховано!» для глядачів або офіційний паспорт делегації для кураторів і журі.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTemplate('voted')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                template === 'voted'
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink)]'
                  : 'bg-[var(--surface-muted)] border-[var(--border)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span className="truncate">Голос зараховано</span>
            </button>
            <button
              type="button"
              onClick={() => setTemplate('passport')}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                template === 'passport'
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--ink)]'
                  : 'bg-[var(--surface-muted)] border-[var(--border)] text-[var(--ink-secondary)] hover:border-[var(--accent)]'
              }`}
            >
              <Award className="w-4 h-4 text-[var(--accent)] shrink-0" />
              <span className="truncate">Паспорт делегації</span>
            </button>
          </div>

          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Ім’я або нікнейм
              </span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value.slice(0, 40))}
                placeholder="Наприклад, Тарас або Team UA"
                className="min-input w-full px-3 py-2 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Країна / делегація
              </span>
              <select
                value={selectedCountryId}
                onChange={(e) => setSelectedCountryId(e.target.value)}
                className="min-input w-full px-3 py-2 text-xs"
              >
                <option value="">Без конкретної країни</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.nameUk} — {c.artist}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                Підпис / девіз (необов’язково)
              </span>
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value.slice(0, 72))}
                placeholder="Вболіваю за чесну музику!"
                className="min-input w-full px-3 py-2 text-xs"
              />
            </label>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="min-btn-primary w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-xs cursor-pointer"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{downloaded ? 'Картку збережено!' : 'Завантажити PNG (1080×1350)'}</span>
          </button>
        </div>

        <div className="lg:col-span-6 flex justify-center">
          <div className="w-full max-w-[360px] rounded-2xl overflow-hidden border border-[var(--border-strong)] shadow-2xl bg-[var(--surface-muted)]">
            <canvas
              ref={canvasRef}
              className="w-full h-auto block"
              aria-label="Попередній перегляд картки паспорта делегації"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
