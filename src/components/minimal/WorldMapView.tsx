import { PointerEvent as ReactPointerEvent, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlasData from 'world-atlas/countries-110m.json';
import { Check, Globe2, Medal, Pencil, RotateCcw, Trophy, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { ISO_NUM_TO_ALPHA2, normalizeIsoAlpha2 } from '../../lib/countryIsoMap';
import { updateArchiveStandingRow } from '../../lib/firestoreService';
import { computeFirestoreLeaderboard } from '../../lib/firestoreTypes';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { ReactionWall } from './ReactionWall';

interface WorldMapViewProps {
  onOpenArchive: (archiveId: string) => void;
  onSignIn: () => void;
  notify: (kind: NotificationKind, title: string, message: string) => void;
}

interface MapCountryStats {
  code: string;
  countryId: string;
  nameUk: string;
  nameEn: string;
  isCurrent: boolean;
  currentArtist?: string;
  currentSong?: string;
  currentRank?: number;
  currentPoints?: number;
  appearances: number;
  wins: number;
  podiums: number;
  bestRank: number | null;
  totalPoints: number;
  entries: Array<{
    archiveId: string;
    standingIndex: number;
    title: string;
    year: string;
    rank: number;
    artist: string;
    songTitle: string;
    juryPoints: number;
    telePoints: number;
    totalPoints: number;
  }>;
}

const MAP_WIDTH = 960;
const MAP_HEIGHT = 480;

export function WorldMapView({ onOpenArchive, onSignIn, notify }: WorldMapViewProps) {
  const { isAdmin, config, countries, archives, juryVotes, teleVotes } = useFirebase();
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    rank: number;
    artist: string;
    songTitle: string;
    juryPoints: number;
    telePoints: number;
    totalPoints: number;
  }>({
    rank: 1,
    artist: '',
    songTitle: '',
    juryPoints: 0,
    telePoints: 0,
    totalPoints: 0,
  });
  const [savingRow, setSavingRow] = useState(false);
  const [hovered, setHovered] = useState<{ code: string; x: number; y: number; w: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const liveStanding = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  // Build country geometry paths once
  const geoFeatures = useMemo(() => {
    const topo = worldAtlasData as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>;
    const fc = feature(topo, topo.objects.countries);
    const projection = geoNaturalEarth1().fitExtent(
      [
        [10, 10],
        [MAP_WIDTH - 10, MAP_HEIGHT - 10],
      ],
      fc
    );
    const pathGen = geoPath(projection);
    return fc.features
      .map((f) => {
        const rawId = String(f.id ?? '').padStart(3, '0');
        const alpha2 = ISO_NUM_TO_ALPHA2[rawId] || '';
        const d = pathGen(f) || '';
        return { id: rawId, alpha2, name: f.properties?.name || alpha2, d };
      })
      .filter((f) => Boolean(f.d) && f.id !== '010'); // exclude Antarctica for cleaner aspect
  }, []);

  // Aggregate participation stats according to active season filter
  const countryMap = useMemo(() => {
    const map = new Map<string, MapCountryStats>();

    const ensure = (rawCode: string, countryId: string, nameUk: string, nameEn: string) => {
      const resolved = resolveCountryEntry({ code: rawCode, nameUk, nameEn });
      const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(rawCode);
      let item = map.get(code);
      if (!item) {
        item = {
          code,
          countryId: countryId || code.toLowerCase(),
          nameUk: resolved.code !== 'XX' ? resolved.uk : (nameUk || code),
          nameEn: resolved.code !== 'XX' ? resolved.en : (nameEn || nameUk || code),
          isCurrent: false,
          appearances: 0,
          wins: 0,
          podiums: 0,
          bestRank: null,
          totalPoints: 0,
          entries: [],
        };
        map.set(code, item);
      } else if (resolved.code !== 'XX') {
        item.nameUk = resolved.uk;
        item.nameEn = resolved.en;
      }
      return item;
    };

    const includeCurrent = seasonFilter === 'all' || seasonFilter === 'current';
    if (includeCurrent) {
      for (const c of countries) {
        const item = ensure(c.code, c.id, c.nameUk, c.nameEn);
        const row = liveStanding.leaderboard.find((r) => r.country.id === c.id);
        item.isCurrent = true;
        item.currentArtist = c.artist;
        item.currentSong = c.songTitle;
        if (config.resultsPublic && row) {
          item.currentPoints = row.totalPoints;
          item.currentRank = row.rank;
        }
      }
    }

    const filteredArchives =
      seasonFilter === 'all'
        ? archives
        : seasonFilter === 'current'
          ? []
          : archives.filter((a) => a.id === seasonFilter);

    for (const arch of filteredArchives) {
      for (let standingIndex = 0; standingIndex < arch.standings.length; standingIndex++) {
        const s = arch.standings[standingIndex];
        const item = ensure(s.code, s.countryId, s.nameUk, s.nameEn);
        item.appearances += 1;
        item.totalPoints += s.totalPoints;
        if (s.rank === 1) item.wins += 1;
        if (s.rank <= 3) item.podiums += 1;
        if (item.bestRank === null || s.rank < item.bestRank) item.bestRank = s.rank;
        item.entries.push({
          archiveId: arch.id,
          standingIndex,
          title: arch.title,
          year: arch.contestYear,
          rank: s.rank,
          artist: s.artist,
          songTitle: s.songTitle,
          juryPoints: s.juryPoints,
          telePoints: s.telePoints,
          totalPoints: s.totalPoints,
        });
      }
    }

    for (const item of map.values()) {
      item.entries.sort((a, b) => b.year.localeCompare(a.year));
    }

    return map;
  }, [seasonFilter, countries, archives, liveStanding.leaderboard, config.resultsPublic]);

  const sortedParticipants = useMemo(
    () =>
      Array.from(countryMap.values()).sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        return a.nameUk.localeCompare(b.nameUk, 'uk');
      }),
    [countryMap]
  );

  const selected = selectedCode ? countryMap.get(selectedCode) || null : null;
  const hoveredStats = hovered ? countryMap.get(hovered.code) || null : null;

  const sortedArchives = useMemo(
    () => [...archives].sort((a, b) => a.title.localeCompare(b.title, 'uk')),
    [archives]
  );

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (hovered) {
      setHovered({
        ...hovered,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        w: rect.width,
      });
    }
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      setPan({
        x: Math.max(-420, Math.min(420, dragRef.current.origX + dx)),
        y: Math.max(-240, Math.min(240, dragRef.current.origY + dy)),
      });
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    setIsDragging(false);
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const totalCountries = countryMap.size;
  const totalWins = sortedParticipants.reduce((acc, c) => acc + c.wins, 0);

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
            <Globe2 className="w-7 h-7 text-[var(--accent)]" />
            <span>Мапа учасників</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
            Клікніть по країні на карті світу, щоб відкрити її заявку, результати й історію виступів.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            className="min-input px-3.5 py-2 text-xs font-semibold min-w-[200px]"
            aria-label="Фільтр сезону"
          >
            <option value="all">Усі сезони ({sortedParticipants.length})</option>
            <option value="current">Поточний сезон ({countries.length})</option>
            {sortedArchives.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title} ({a.standings.length})
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--glass-bg-strong)] p-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink)]"
              aria-label="Збільшити"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, +(z - 0.5).toFixed(1));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                })
              }
              className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink)]"
              aria-label="Зменшити"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink)]"
              aria-label="Скинути масштаб"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Map Card */}
      <ScrollReveal>
        <div className="min-card p-3 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[var(--ink-secondary)]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[var(--gold)] border border-black/15" />
                <span>Переможці</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[var(--accent)]" />
                <span>Поточний сезон</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-sm"
                  style={{ background: 'color-mix(in srgb, var(--accent) 48%, transparent)' }}
                />
                <span>Минулі сезони</span>
              </span>
            </div>
            <div className="font-tabular text-[var(--ink-muted)]">
              Країн: <strong className="text-[var(--ink)]">{totalCountries}</strong>
              {totalWins > 0 && (
                <>
                  {' '}· Перемог: <strong className="text-[var(--ink)]">{totalWins}</strong>
                </>
              )}
              {' '}· Масштаб: <strong className="text-[var(--ink)]">{zoom.toFixed(1)}×</strong>
            </div>
          </div>

          <div
            className="relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]"
            style={{ aspectRatio: '2 / 1' }}
          >
            <svg
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className={`w-full h-full select-none ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => {
                handlePointerUp();
                setHovered(null);
              }}
            >
              <g
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {geoFeatures.map((geo) => {
                  const stats = geo.alpha2 ? countryMap.get(geo.alpha2) : undefined;
                  const isSelected = Boolean(geo.alpha2 && geo.alpha2 === selectedCode);
                  const isWinner = Boolean(stats && stats.wins > 0);
                  const isCurrent = Boolean(stats?.isCurrent);

                  let fill = 'color-mix(in srgb, var(--ink) 10%, transparent)';
                  if (isWinner) fill = 'var(--gold)';
                  else if (isCurrent) fill = 'var(--accent)';
                  else if (stats) fill = 'color-mix(in srgb, var(--accent) 50%, transparent)';

                  return (
                    <path
                      key={geo.id}
                      d={geo.d}
                      fill={fill}
                      stroke={isSelected ? 'var(--ink)' : 'color-mix(in srgb, var(--bg) 75%, transparent)'}
                      strokeWidth={isSelected ? 1.8 / zoom : 0.65 / zoom}
                      className={
                        stats
                          ? 'cursor-pointer transition-[opacity,filter] duration-150 hover:brightness-110'
                          : 'transition-opacity duration-150 hover:opacity-75'
                      }
                      onMouseEnter={(e) => {
                        if (!stats || !geo.alpha2) return;
                        const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                        setHovered({
                          code: geo.alpha2,
                          x: rect ? e.clientX - rect.left : 0,
                          y: rect ? e.clientY - rect.top : 0,
                          w: rect ? rect.width : 600,
                        });
                      }}
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => {
                        if (stats && geo.alpha2) setSelectedCode(geo.alpha2);
                      }}
                    />
                  );
                })}
              </g>
            </svg>

            {hoveredStats && hovered && (
              <div
                className="pointer-events-none absolute z-20 max-w-[220px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 shadow-lg text-xs"
                style={{
                  left: Math.max(8, Math.min(hovered.x + 14, Math.max(8, hovered.w - 232))),
                  top: Math.max(8, hovered.y - 54),
                }}
              >
                <div className="flex items-center gap-2 font-bold text-[var(--ink)]">
                  <CountryFlag code={hoveredStats.code} size="sm" />
                  <span>{hoveredStats.nameUk}</span>
                </div>
                <div className="mt-0.5 text-[11px] font-tabular text-[var(--ink-muted)]">
                  {hoveredStats.isCurrent && hoveredStats.currentArtist
                    ? `${hoveredStats.currentArtist} — «${hoveredStats.currentSong}»`
                    : `Участей: ${hoveredStats.appearances} · Балів: ${hoveredStats.totalPoints}`}
                  {hoveredStats.wins > 0 ? ` · 🏆 ${hoveredStats.wins}` : ''}
                </div>
              </div>
            )}
          </div>
        </div>
      </ScrollReveal>

      {/* Participating Countries Grid */}
      <ScrollReveal>
        <div className="space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
            Країни у вибраному сезоні ({sortedParticipants.length})
          </h2>
          {sortedParticipants.length === 0 ? (
            <div className="min-card p-6 text-sm text-[var(--ink-muted)]">
              Поки що немає учасників для цього фільтра. Імпортуйте сезони STARVISION у розділі «Адмін → Telegram і сезони».
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedParticipants.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setSelectedCode(c.code)}
                  className="min-card sv-glass-hover p-4 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CountryFlag code={c.code} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--ink)] truncate flex items-center gap-1.5">
                        <span className="truncate">{c.nameUk}</span>
                        {c.wins > 0 && <Trophy className="w-3.5 h-3.5 text-[var(--gold)] shrink-0" />}
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] truncate">
                        {c.currentArtist || c.entries[0]?.artist || '—'}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-tabular">
                    <div className="text-sm font-extrabold text-[var(--ink)]">
                      {c.totalPoints || c.currentPoints || 0}
                    </div>
                    <div className="text-[10px] text-[var(--ink-muted)]">
                      {c.appearances > 0 ? `${c.appearances} сез.` : 'поточн.'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </ScrollReveal>

      {/* Country Detail Modal via Portal */}
      {selected &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
            onClick={() => {
              setEditingKey(null);
              setSelectedCode(null);
            }}
          >
            <div
              className="sv-modal-card w-full max-w-xl max-h-[88vh] overflow-y-auto min-scroll p-6 space-y-5 sv-view-enter"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
                <div className="flex items-center gap-3">
                  <CountryFlag code={selected.code} size="lg" />
                  <div>
                    <h3 className="font-display text-xl font-black text-[var(--ink)]">
                      {selected.nameUk}
                    </h3>
                    <div className="text-xs text-[var(--ink-muted)] font-semibold">
                      {selected.nameEn} · {selected.code}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingKey(null);
                    setSelectedCode(null);
                  }}
                  className="p-1.5 rounded-xl hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink-muted)]"
                  aria-label="Закрити"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl bg-[var(--surface-muted)] p-3">
                  <div className="font-tabular text-lg font-black text-[var(--ink)]">
                    {selected.appearances + (selected.isCurrent ? 1 : 0)}
                  </div>
                  <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Участей</div>
                </div>
                <div className="rounded-xl bg-[var(--surface-muted)] p-3">
                  <div className="font-tabular text-lg font-black text-[var(--gold)]">
                    {selected.wins}
                  </div>
                  <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Перемог</div>
                </div>
                <div className="rounded-xl bg-[var(--surface-muted)] p-3">
                  <div className="font-tabular text-lg font-black text-[var(--accent)]">
                    {selected.podiums}
                  </div>
                  <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Топ-3</div>
                </div>
                <div className="rounded-xl bg-[var(--surface-muted)] p-3">
                  <div className="font-tabular text-lg font-black text-[var(--ink)]">
                    {selected.totalPoints}
                  </div>
                  <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Балів</div>
                </div>
              </div>

              {selected.isCurrent && selected.currentArtist && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    Заявка поточного сезону
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-[var(--ink)]">
                      {selected.currentArtist}
                    </div>
                    <div className="text-sm text-[var(--ink-secondary)]">
                      «{selected.currentSong}»
                    </div>
                  </div>
                  <ReactionWall
                    entryKey={`cur_${selected.countryId}`}
                    onSignIn={onSignIn}
                    notify={notify}
                  />
                </div>
              )}

              {selected.entries.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Історія сезонів ({selected.entries.length})
                  </div>
                  <div className="divide-y divide-[var(--border)] rounded-2xl border border-[var(--border)]">
                    {selected.entries.map((entry, idx) => {
                      const rowKey = `${entry.archiveId}_${entry.standingIndex}_${idx}`;
                      const isEditing = isAdmin && editingKey === rowKey;
                      return (
                        <div
                          key={rowKey}
                          className="p-3.5 flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingKey(null);
                                  setSelectedCode(null);
                                  onOpenArchive(entry.archiveId);
                                }}
                                className="text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer text-left"
                              >
                                {entry.title}
                              </button>
                              <div className="text-xs font-bold text-[var(--ink)] truncate">
                                {entry.artist} — «{entry.songTitle}»
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="text-right font-tabular">
                                <div className="text-xs font-black text-[var(--ink)] flex items-center justify-end gap-1">
                                  {entry.rank <= 3 && <Medal className="w-3.5 h-3.5 text-[var(--gold)]" />}
                                  <span>#{entry.rank}</span>
                                </div>
                                <div className="text-[11px] font-bold text-[var(--ink-muted)]">
                                  {entry.totalPoints} балів
                                </div>
                              </div>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditing) {
                                      setEditingKey(null);
                                    } else {
                                      setEditingKey(rowKey);
                                      setEditDraft({
                                        rank: entry.rank,
                                        artist: entry.artist,
                                        songTitle: entry.songTitle,
                                        juryPoints: entry.juryPoints,
                                        telePoints: entry.telePoints,
                                        totalPoints: entry.totalPoints,
                                      });
                                    }
                                  }}
                                  className={`p-1.5 rounded-lg border cursor-pointer transition-colors ${
                                    isEditing
                                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                                      : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--accent)] hover:border-[var(--accent)]'
                                  }`}
                                  title="Редагувати місце та бали"
                                  aria-label="Редагувати місце та бали"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {isEditing && (
                            <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--surface-muted)] p-3 space-y-2.5">
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                <label className="space-y-1">
                                  <span className="font-semibold text-[var(--ink-muted)]">Місце</span>
                                  <input
                                    type="number"
                                    min={1}
                                    max={200}
                                    value={editDraft.rank}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({
                                        ...d,
                                        rank: Math.max(1, Number(e.target.value) || 1),
                                      }))
                                    }
                                    className="min-input w-full px-2.5 py-1.5 text-xs font-tabular font-bold"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="font-semibold text-[var(--ink-muted)]">Журі</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editDraft.juryPoints}
                                    onChange={(e) => {
                                      const j = Math.max(0, Number(e.target.value) || 0);
                                      setEditDraft((d) => ({
                                        ...d,
                                        juryPoints: j,
                                        totalPoints: j + d.telePoints,
                                      }));
                                    }}
                                    className="min-input w-full px-2.5 py-1.5 text-xs font-tabular"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="font-semibold text-[var(--ink-muted)]">Глядачі</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editDraft.telePoints}
                                    onChange={(e) => {
                                      const t = Math.max(0, Number(e.target.value) || 0);
                                      setEditDraft((d) => ({
                                        ...d,
                                        telePoints: t,
                                        totalPoints: d.juryPoints + t,
                                      }));
                                    }}
                                    className="min-input w-full px-2.5 py-1.5 text-xs font-tabular"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="font-semibold text-[var(--ink-muted)]">Разом</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={editDraft.totalPoints}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({
                                        ...d,
                                        totalPoints: Math.max(0, Number(e.target.value) || 0),
                                      }))
                                    }
                                    className="min-input w-full px-2.5 py-1.5 text-xs font-tabular font-bold"
                                  />
                                </label>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                <label className="space-y-1">
                                  <span className="font-semibold text-[var(--ink-muted)]">Артист</span>
                                  <input
                                    value={editDraft.artist}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({ ...d, artist: e.target.value }))
                                    }
                                    className="min-input w-full px-2.5 py-1.5 text-xs"
                                  />
                                </label>
                                <label className="space-y-1">
                                  <span className="font-semibold text-[var(--ink-muted)]">Пісня</span>
                                  <input
                                    value={editDraft.songTitle}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({ ...d, songTitle: e.target.value }))
                                    }
                                    className="min-input w-full px-2.5 py-1.5 text-xs"
                                  />
                                </label>
                              </div>
                              <div className="flex justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingKey(null)}
                                  className="min-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
                                >
                                  Скасувати
                                </button>
                                <button
                                  type="button"
                                  disabled={savingRow}
                                  onClick={async () => {
                                    const arch = archives.find((a) => a.id === entry.archiveId);
                                    if (!arch) return;
                                    setSavingRow(true);
                                    try {
                                      await updateArchiveStandingRow(arch, entry.standingIndex, editDraft);
                                      setEditingKey(null);
                                      notify(
                                        'success',
                                        'Оновлено',
                                        `${selected.nameUk} у сезоні «${entry.title}»: #${editDraft.rank} місце, ${editDraft.totalPoints} балів.`
                                      );
                                    } catch (err) {
                                      notify(
                                        'error',
                                        'Помилка збереження',
                                        err instanceof Error ? err.message : 'Не вдалося оновити місце.'
                                      );
                                    } finally {
                                      setSavingRow(false);
                                    }
                                  }}
                                  className="min-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>{savingRow ? 'Збереження...' : 'Зберегти'}</span>
                                </button>
                              </div>
                            </div>
                          )}

                          <ReactionWall
                            entryKey={`arch_${entry.archiveId}_${selected.code}`}
                            compact
                            onSignIn={onSignIn}
                            notify={notify}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
