import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Image as ImageIcon, Sparkles } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { computeFirestoreLeaderboard } from '../../lib/firestoreTypes';
import {
  downloadPosterPng,
  PosterOptions,
  PosterTemplate,
  renderPosterToCanvas,
} from '../../lib/exportPosterPng';

const TEMPLATES: Array<{ id: PosterTemplate; label: string; hint: string }> = [
  { id: 'final', label: 'Фінальна афіша', hint: 'Загальний анонс шоу' },
  { id: 'winner', label: 'Переможець сезону', hint: 'Картка лідера та бали' },
  { id: 'max-points', label: 'Макс. балів від країни', hint: 'Для оголошення 25 / 12' },
  { id: 'deadline', label: 'Голосування й дедлайн', hint: 'Нагадування учасникам' },
];

export function PosterGeneratorPanel() {
  const { config, countries, juryVotes, teleVotes, activeTheme } = useFirebase();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const { winner } = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  const maxJuryScore = useMemo(
    () => (config.juryPoints.length > 0 ? Math.max(...config.juryPoints) : 25),
    [config.juryPoints]
  );

  const [template, setTemplate] = useState<PosterTemplate>('final');
  const [selectedCountryId, setSelectedCountryId] = useState<string>('');
  const [headline, setHeadline] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('');
  const [footer, setFooter] = useState<string>('');
  const [downloadedNotice, setDownloadedNotice] = useState(false);

  const targetCountry = useMemo(() => {
    if (selectedCountryId) return countries.find((c) => c.id === selectedCountryId) || null;
    if (template === 'winner' && winner) return winner.country;
    return countries[0] || null;
  }, [selectedCountryId, countries, template, winner]);

  const posterOptions = useMemo<PosterOptions>(() => {
    const defaultHeadline =
      template === 'winner'
        ? winner
          ? `${winner.country.nameUk} перемагає!`
          : 'Хто забере кубок сезону?'
        : template === 'max-points'
          ? `Наші ${maxJuryScore} балів летять!`
          : template === 'deadline'
            ? 'Останній шанс проголосувати'
            : `Великий фінал у ${config.hostCity || 'прямому ефірі'}`;

    const defaultSubtitle =
      template === 'winner'
        ? winner
          ? `${winner.country.artist} — ${winner.country.songTitle}`
          : config.slogan
        : template === 'max-points'
          ? targetCountry
            ? `Найвища оцінка журі для ${targetCountry.nameUk}`
            : 'Оберіть країну для вручення найвищого балу'
          : template === 'deadline'
            ? `Дедлайн журі: ${config.juryDeadline || 'незабаром'}`
            : config.slogan || 'Офіційний міжнародний музичний конкурс';

    const highlightValue =
      template === 'winner'
        ? winner
          ? String(winner.totalPoints)
          : 'TOP 1'
        : template === 'max-points'
          ? String(maxJuryScore)
          : template === 'deadline'
            ? `${countries.length}`
            : config.contestYear || '2026';

    const highlightLabel =
      template === 'winner'
        ? winner
          ? 'ЗАГАЛЬНІ БАЛИ'
          : 'ПОРЯДОК ВИСТУПІВ'
        : template === 'max-points'
          ? 'НАЙВИЩИЙ БАЛ'
          : template === 'deadline'
            ? 'КРАЇН У ФІНАЛІ'
            : config.hostCity
              ? `${config.hostCity} · ${config.hostCountry}`.trim()
              : 'ЖИВЕ ГОЛОСУВАННЯ';

    return {
      template,
      contestName: config.contestName,
      contestYear: config.contestYear,
      headline: headline.trim() || defaultHeadline,
      subtitle: subtitle.trim() || defaultSubtitle,
      highlightValue,
      highlightLabel,
      countryCode:
        template === 'winner' || template === 'max-points'
          ? targetCountry?.code
          : config.hostCountryCode,
      countryName:
        template === 'winner' || template === 'max-points'
          ? targetCountry?.nameUk
          : config.hostCountry,
      artistSong:
        template === 'winner' && winner
          ? `${winner.country.artist} — ${winner.country.songTitle}`
          : template === 'max-points' && targetCountry
            ? `${targetCountry.artist} — ${targetCountry.songTitle}`
            : undefined,
      footer: footer.trim() || `${config.contestName} · ${config.headerNote || 'Офіційна афіша'}`,
      theme: activeTheme,
    };
  }, [
    template,
    winner,
    maxJuryScore,
    targetCountry,
    countries.length,
    config,
    headline,
    subtitle,
    footer,
    activeTheme,
  ]);

  useEffect(() => {
    if (canvasRef.current) {
      renderPosterToCanvas(canvasRef.current, posterOptions);
    }
  }, [posterOptions]);

  const handleDownload = () => {
    downloadPosterPng(
      posterOptions,
      `${config.contestName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${template}.png`
    );
    setDownloadedNotice(true);
    window.setTimeout(() => setDownloadedNotice(false), 2600);
  };

  return (
    <div className="sv-glass rounded-2xl p-5 sm:p-6 sv-enter">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-lg font-bold tracking-tight flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-[var(--accent)]" />
            Генератор вертикальних афіш 9:16
          </h3>
          <p className="text-sm text-[var(--ink-secondary)] mt-0.5">
            Формат 1080×1920 PNG для Stories, Reels та публікацій у живій стрічці.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition cursor-pointer"
        >
          <Download className="w-4 h-4" />
          {downloadedNotice ? 'Афішу збережено!' : 'Завантажити PNG 9:16'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {TEMPLATES.map((tpl) => {
              const active = tpl.id === template;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplate(tpl.id)}
                  className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-muted)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="text-sm font-semibold text-[var(--ink)]">{tpl.label}</div>
                  <div className="text-xs text-[var(--ink-muted)] mt-0.5">{tpl.hint}</div>
                </button>
              );
            })}
          </div>

          {(template === 'winner' || template === 'max-points') && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--ink-secondary)]">
                Країна на афіші
              </span>
              <select
                value={selectedCountryId || targetCountry?.id || ''}
                onChange={(e) => setSelectedCountryId(e.target.value)}
                className="sv-input w-full px-3 py-2 text-sm rounded-xl"
              >
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.nameUk} ({c.artist})
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              Заголовок (необов’язково — є авто-текст)
            </span>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder={posterOptions.headline}
              maxLength={90}
              className="sv-input w-full px-3 py-2 text-sm rounded-xl"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              Підзаголовок
            </span>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder={posterOptions.subtitle}
              maxLength={140}
              className="sv-input w-full px-3 py-2 text-sm rounded-xl"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              Нижній підпис
            </span>
            <input
              type="text"
              value={footer}
              onChange={(e) => setFooter(e.target.value)}
              placeholder={posterOptions.footer}
              maxLength={100}
              className="sv-input w-full px-3 py-2 text-sm rounded-xl"
            />
          </label>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3 flex items-center gap-2.5 text-xs text-[var(--ink-secondary)]">
            <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
            Кольори афіші автоматично синхронізуються з активною темою сайту (світлою або темною).
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="w-full max-w-[290px] rounded-2xl overflow-hidden border border-[var(--border-strong)] shadow-2xl bg-[var(--bg)]">
            <canvas
              ref={canvasRef}
              className="w-full h-auto block"
              aria-label="Прев'ю вертикальної афіші 9:16"
            />
          </div>
          <span className="text-xs text-[var(--ink-muted)] mt-2 tabular-nums">
            Розмір файлу: 1080 × 1920 px (PNG)
          </span>
        </div>
      </div>
    </div>
  );
}
