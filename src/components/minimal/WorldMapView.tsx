import { PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlasData from 'world-atlas/countries-110m.json';
import { ArrowLeft, Check, Globe2, Medal, Pencil, RotateCcw, Search, Trophy, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useFirebase } from '../../lib/FirebaseContext';
import { ISO_NUM_TO_ALPHA2, normalizeIsoAlpha2 } from '../../lib/countryIsoMap';
import { updateArchiveStandingRow } from '../../lib/firestoreService';
import { computeFirestoreLeaderboard } from '../../lib/firestoreTypes';
import { compareSeasons } from '../../lib/seasonOrder';
import { resolveCountryEntry } from '../../lib/telegramSongParser';
import { NotificationKind } from '../../shared/types';
import { applyCountryFlagGlow } from '../../lib/contestAwards';
import { CountryFlag } from '../CountryFlag';
import { ScrollReveal } from '../ScrollReveal';
import { EntryReviewsPanel } from './EntryReviewsPanel';
import { ReactionWall } from './ReactionWall';

interface WorldMapViewProps {
  onBack?: () => void;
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

type RegionKey = 'world' | 'europe' | 'asia' | 'americas';

const MAP_WIDTH = 960;
const MAP_HEIGHT = 480;

// Microstates, small islands & home-nations missing or sub-pixel in 110m Natural Earth
const MICROSTATE_COORDS: Record<string, [number, number]> = {
  AD: [1.5218, 42.5063],
  MC: [7.4246, 43.7384],
  SM: [12.4578, 43.9424],
  VA: [12.4534, 41.9029],
  LI: [9.5554, 47.166],
  MT: [14.5146, 35.8989],
  LU: [6.1296, 49.8153],
  CY: [33.4299, 35.1264],
  SG: [103.8198, 1.3521],
  HK: [114.1694, 22.3193],
  MO: [113.5439, 22.1987],
  BH: [50.5577, 26.0667],
  MV: [73.2207, 3.2028],
  MU: [57.5522, -20.3484],
  SC: [55.492, -4.6796],
  BB: [-59.5432, 13.1939],
  LC: [-60.9789, 13.9094],
  CV: [-23.5133, 14.933],
  ENG: [-1.5, 52.5],
  SCT: [-4.2, 56.8],
  WLS: [-3.7, 52.2],
  GG: [-2.58, 49.45],
  JE: [-2.13, 49.21],
};

const REGION_PRESETS: Array<{
  key: RegionKey;
  label: string;
  lon: number;
  lat: number;
  zoom: number;
}> = [
  { key: 'world', label: 'Весь світ', lon: 0, lat: 15, zoom: 1 },
  { key: 'europe', label: 'Європа', lon: 14, lat: 51, zoom: 3.1 },
  { key: 'asia', label: 'Азія та Океанія', lon: 92, lat: 24, zoom: 2.0 },
  { key: 'americas', label: 'Америка', lon: -78, lat: 18, zoom: 2.0 },
];

function clampPan(nextPan: { x: number; y: number }, targetZoom: number) {
  if (targetZoom <= 1) return { x: 0, y: 0 };
  const maxX = ((targetZoom - 1) * MAP_WIDTH) / 2;
  const maxY = ((targetZoom - 1) * MAP_HEIGHT) / 2;
  return {
    x: Math.max(-maxX, Math.min(maxX, nextPan.x)),
    y: Math.max(-maxY, Math.min(maxY, nextPan.y)),
  };
}

export function WorldMapView({ onBack, onOpenArchive, onSignIn, notify }: WorldMapViewProps) {
  const { isAdmin, config, countries, archives, juryVotes, teleVotes } = useFirebase();
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeRegion, setActiveRegion] = useState<RegionKey>('world');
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
  const [hovered, setHovered] = useState<{
    code: string;
    label: string;
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    applyCountryFlagGlow(selectedCode);
    return () => {
      applyCountryFlagGlow(null);
    };
  }, [selectedCode]);

  useEffect(() => {
    if (!selectedCode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEditingKey(null);
        setSelectedCode(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCode]);

  const liveStanding = useMemo(
    () => computeFirestoreLeaderboard(countries, juryVotes, teleVotes, config.juryPoints),
    [countries, juryVotes, teleVotes, config.juryPoints]
  );

  // Build map projection, ocean sphere, graticule, and country geometries once
  const mapGeometry = useMemo(() => {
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
    const spherePath = pathGen({ type: 'Sphere' }) || '';
    const graticulePath = pathGen(geoGraticule10()) || '';

    const features = fc.features
      .map((f, idx) => {
        const rawId = f.id != null ? String(f.id).padStart(3, '0') : '';
        const propsName = f.properties?.name || '';
        let alpha2 = rawId ? ISO_NUM_TO_ALPHA2[rawId] || '' : '';
        if (!alpha2 && propsName === 'Kosovo') alpha2 = 'XK';
        const resolved = alpha2
          ? resolveCountryEntry({ code: alpha2, nameEn: propsName })
          : { code: 'XX', uk: propsName, en: propsName };
        const displayName = resolved.code !== 'XX' ? resolved.uk : propsName || alpha2 || 'Територія';
        const d = pathGen(f) || '';
        return {
          key: rawId || `feat_${idx}`,
          id: rawId,
          alpha2,
          name: displayName,
          d,
        };
      })
      .filter((f) => Boolean(f.d) && f.id !== '010');

    return { projection, spherePath, graticulePath, features };
  }, []);

  // Aggregate participation stats according to active season filter
  const countryMap = useMemo(() => {
    const map = new Map<string, MapCountryStats>();

    const ensure = (rawCode: string, countryId: string, nameUk: string, nameEn: string) => {
      const resolved = resolveCountryEntry({ code: rawCode, nameUk, nameEn });
      const code = resolved.code !== 'XX' ? resolved.code : normalizeIsoAlpha2(rawCode) || 'XX';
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

    const archiveById = new Map(archives.map((a) => [a.id, a]));
    for (const item of map.values()) {
      item.entries.sort((a, b) => {
        const archA = archiveById.get(a.archiveId);
        const archB = archiveById.get(b.archiveId);
        return compareSeasons(
          { sortOrder: archA?.sortOrder, title: a.title, year: a.year, archivedAt: archA?.archivedAt },
          { sortOrder: archB?.sortOrder, title: b.title, year: b.year, archivedAt: archB?.archivedAt }
        );
      });
    }

    return map;
  }, [seasonFilter, countries, archives, liveStanding.leaderboard, config.resultsPublic]);

  // Projected pin markers for microstates & small European/island territories present in countryMap
  const microPins = useMemo(() => {
    const pins: Array<{ code: string; x: number; y: number; stats: MapCountryStats }> = [];
    for (const [code, coords] of Object.entries(MICROSTATE_COORDS)) {
      const stats = countryMap.get(code);
      if (!stats) continue;
      const pt = mapGeometry.projection(coords);
      if (!pt) continue;
      pins.push({ code, x: pt[0], y: pt[1], stats });
    }
    return pins;
  }, [countryMap, mapGeometry.projection]);

  const sortedParticipants = useMemo(
    () =>
      Array.from(countryMap.values()).sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        return a.nameUk.localeCompare(b.nameUk, 'uk');
      }),
    [countryMap]
  );

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sortedParticipants;
    return sortedParticipants.filter(
      (c) =>
        c.nameUk.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.currentArtist && c.currentArtist.toLowerCase().includes(q)) ||
        (c.currentSong && c.currentSong.toLowerCase().includes(q)) ||
        c.entries.some(
          (e) =>
            e.artist.toLowerCase().includes(q) || e.songTitle.toLowerCase().includes(q)
        )
    );
  }, [sortedParticipants, searchQuery]);

  const selected = selectedCode ? countryMap.get(selectedCode) || null : null;
  const hoveredStats = hovered && hovered.code ? countryMap.get(hovered.code) || null : null;

  const sortedArchives = useMemo(
    () =>
      [...archives].sort((a, b) =>
        compareSeasons(
          { sortOrder: a.sortOrder, title: a.title, year: a.contestYear, archivedAt: a.archivedAt },
          { sortOrder: b.sortOrder, title: b.title, year: b.contestYear, archivedAt: b.archivedAt }
        )
      ),
    [archives]
  );

  const focusRegion = (presetKey: RegionKey) => {
    const preset = REGION_PRESETS.find((r) => r.key === presetKey);
    if (!preset) return;
    setActiveRegion(presetKey);
    if (preset.zoom <= 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const pt = mapGeometry.projection([preset.lon, preset.lat]);
    if (!pt) return;
    const nextPan = {
      x: preset.zoom * (MAP_WIDTH / 2 - pt[0]),
      y: preset.zoom * (MAP_HEIGHT / 2 - pt[1]),
    };
    setZoom(preset.zoom);
    setPan(clampPan(nextPan, preset.zoom));
  };

  const stepZoom = (delta: number) => {
    setZoom((prevZoom) => {
      const nextZoom = Math.max(1, Math.min(5, +(prevZoom + delta).toFixed(1)));
      if (nextZoom <= 1) {
        setPan({ x: 0, y: 0 });
        setActiveRegion('world');
      } else {
        setPan((prevPan) =>
          clampPan(
            {
              x: prevPan.x * (nextZoom / prevZoom),
              y: prevPan.y * (nextZoom / prevZoom),
            },
            nextZoom
          )
        );
      }
      return nextZoom;
    });
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (hovered) {
      setHovered({
        ...hovered,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        w: rect.width,
        h: rect.height,
      });
    }
    if (dragRef.current.active && rect.width > 0 && rect.height > 0) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 5) {
        dragRef.current.moved = true;
      }
      const scaleX = MAP_WIDTH / rect.width;
      const scaleY = MAP_HEIGHT / rect.height;
      setPan(
        clampPan(
          {
            x: dragRef.current.origX + dx * scaleX,
            y: dragRef.current.origY + dy * scaleY,
          },
          zoom
        )
      );
    }
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    setIsDragging(false);
    window.setTimeout(() => {
      dragRef.current.moved = false;
    }, 50);
  };

  const totalCountries = countryMap.size;
  const totalWins = sortedParticipants.reduce((acc, c) => acc + c.wins, 0);
  const unmappedCount = countryMap.has('XX') ? 1 : 0;

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[var(--border)] pb-4">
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
            <h1 className="font-display text-2xl sm:text-3xl font-black text-[var(--ink)] flex items-center gap-2.5">
              <Globe2 className="w-7 h-7 text-[var(--accent)] shrink-0" />
              <span>Мапа учасників</span>
            </h1>
            <p className="mt-1 text-sm text-[var(--ink-muted)] font-medium">
              Наводьте на будь-яку країну або наближайте Європу й світ, щоб відкрити заявку й історію виступів.
            </p>
          </div>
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
              onClick={() => stepZoom(0.6)}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink)]"
              title="Наблизити"
              aria-label="Збільшити"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepZoom(-0.6)}
              disabled={zoom <= 1}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink)] disabled:opacity-40"
              title="Віддалити"
              aria-label="Зменшити"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => focusRegion('world')}
              className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] cursor-pointer text-[var(--ink)]"
              title="Показати весь світ"
              aria-label="Скинути масштаб"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Map Card */}
      <ScrollReveal>
        <div className="min-card p-3 sm:p-5 space-y-3.5">
          {/* Legend & Region Quick-Focus */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[var(--ink-secondary)]">
            <div className="flex flex-wrap items-center gap-3.5">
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
                  className="w-3 h-3 rounded-sm border border-black/10"
                  style={{ background: 'color-mix(in srgb, var(--accent) 52%, var(--surface))' }}
                />
                <span>Минулі сезони</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
                <span
                  className="w-3 h-3 rounded-sm border border-[var(--border)]"
                  style={{ background: 'color-mix(in srgb, var(--ink) 14%, var(--surface))' }}
                />
                <span>Не брали участі</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {REGION_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => focusRegion(preset.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    activeRegion === preset.key
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-[var(--border)]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive SVG Map */}
          <div
            className="relative w-full overflow-hidden rounded-2xl border border-[var(--border)]"
            style={{
              aspectRatio: '2 / 1',
              background: 'color-mix(in srgb, var(--accent) 5%, var(--surface-muted))',
            }}
          >
            <svg
              viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
              className={`w-full h-full select-none touch-none ${
                zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
              }`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerLeave={() => {
                handlePointerUp();
                setHovered(null);
              }}
            >
              <g
                transform={`translate(${MAP_WIDTH / 2 + pan.x} ${MAP_HEIGHT / 2 + pan.y}) scale(${zoom}) translate(${-MAP_WIDTH / 2} ${-MAP_HEIGHT / 2})`}
                style={{
                  transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                {/* Ocean sphere backdrop */}
                {mapGeometry.spherePath && (
                  <path
                    d={mapGeometry.spherePath}
                    fill="color-mix(in srgb, var(--accent) 7%, var(--bg))"
                    stroke="color-mix(in srgb, var(--ink) 16%, transparent)"
                    strokeWidth={0.9 / zoom}
                  />
                )}

                {/* Subtle cartographic graticule */}
                {mapGeometry.graticulePath && (
                  <path
                    d={mapGeometry.graticulePath}
                    fill="none"
                    stroke="color-mix(in srgb, var(--ink) 8%, transparent)"
                    strokeWidth={0.45 / zoom}
                  />
                )}

                {/* Country polygons */}
                {mapGeometry.features.map((geo) => {
                  const stats = geo.alpha2 ? countryMap.get(geo.alpha2) : undefined;
                  const isSelected = Boolean(geo.alpha2 && geo.alpha2 === selectedCode);
                  const isHovered = Boolean(
                    hovered &&
                      ((geo.alpha2 && hovered.code === geo.alpha2) ||
                        (!geo.alpha2 && hovered.label === geo.name))
                  );
                  const isWinner = Boolean(stats && stats.wins > 0);
                  const isCurrent = Boolean(stats?.isCurrent);

                  let fill = 'color-mix(in srgb, var(--ink) 14%, var(--surface))';
                  if (isWinner) fill = 'var(--gold)';
                  else if (isCurrent) fill = 'var(--accent)';
                  else if (stats) fill = 'color-mix(in srgb, var(--accent) 52%, var(--surface))';

                  return (
                    <path
                      key={geo.key}
                      d={geo.d}
                      fill={fill}
                      fillOpacity={isHovered && !stats ? 0.8 : 1}
                      stroke={
                        isSelected
                          ? 'var(--ink)'
                          : isHovered
                            ? 'var(--ink)'
                            : 'color-mix(in srgb, var(--bg) 82%, transparent)'
                      }
                      strokeWidth={isSelected ? 1.8 / zoom : isHovered ? 1.2 / zoom : 0.65 / zoom}
                      className={
                        stats
                          ? 'cursor-pointer transition-[filter] duration-150 hover:brightness-110'
                          : 'cursor-default transition-opacity duration-150'
                      }
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                        setHovered({
                          code: geo.alpha2 || '',
                          label: geo.name,
                          x: rect ? e.clientX - rect.left : 0,
                          y: rect ? e.clientY - rect.top : 0,
                          w: rect ? rect.width : 600,
                          h: rect ? rect.height : 300,
                        });
                      }}
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => {
                        if (dragRef.current.moved) return;
                        if (stats && geo.alpha2) setSelectedCode(geo.alpha2);
                      }}
                    />
                  );
                })}

                {/* Microstates & small territory markers (Malta, San Marino, Andorra, Monaco, Singapore, etc.) */}
                {microPins.map((pin) => {
                  const isSelected = pin.code === selectedCode;
                  const isWinner = pin.stats.wins > 0;
                  const isCurrent = pin.stats.isCurrent;
                  const pinFill = isWinner
                    ? 'var(--gold)'
                    : isCurrent
                      ? 'var(--accent)'
                      : 'color-mix(in srgb, var(--accent) 68%, var(--surface))';
                  const r = (isSelected ? 5.2 : 4.1) / Math.sqrt(zoom);

                  return (
                    <g
                      key={`pin_${pin.code}`}
                      className="cursor-pointer"
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                        setHovered({
                          code: pin.code,
                          label: pin.stats.nameUk,
                          x: rect ? e.clientX - rect.left : 0,
                          y: rect ? e.clientY - rect.top : 0,
                          w: rect ? rect.width : 600,
                          h: rect ? rect.height : 300,
                        });
                      }}
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => {
                        if (dragRef.current.moved) return;
                        setSelectedCode(pin.code);
                      }}
                    >
                      <circle cx={pin.x} cy={pin.y} r={9 / Math.sqrt(zoom)} fill="transparent" />
                      <circle
                        cx={pin.x}
                        cy={pin.y}
                        r={r}
                        fill={pinFill}
                        stroke={isSelected ? 'var(--ink)' : 'var(--bg)'}
                        strokeWidth={1.3 / Math.sqrt(zoom)}
                      />
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Unified Smart Hover Tooltip */}
            {hovered && (
              <div
                className="pointer-events-none absolute z-20 max-w-[240px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)]/95 backdrop-blur-md px-3 py-2 shadow-lg text-xs"
                style={{
                  left: Math.max(8, Math.min(hovered.x + 14, Math.max(8, hovered.w - 248))),
                  top:
                    hovered.y < 76
                      ? Math.min(Math.max(8, hovered.h - 68), hovered.y + 18)
                      : Math.max(8, hovered.y - 62),
                }}
              >
                <div className="flex items-center gap-2 font-bold text-[var(--ink)]">
                  {hovered.code && <CountryFlag code={hovered.code} size="sm" />}
                  <span className="truncate">{hoveredStats?.nameUk || hovered.label}</span>
                </div>
                {hoveredStats ? (
                  <div className="mt-0.5 text-[11px] font-tabular text-[var(--ink-secondary)]">
                    {hoveredStats.isCurrent && hoveredStats.currentArtist ? (
                      <div className="truncate">
                        {hoveredStats.currentArtist} — «{hoveredStats.currentSong}»
                      </div>
                    ) : (
                      <div>
                        Участей: {hoveredStats.appearances} · Балів: {hoveredStats.totalPoints}
                        {hoveredStats.wins > 0 ? ` · 🏆 ${hoveredStats.wins}` : ''}
                      </div>
                    )}
                    <div className="text-[10px] text-[var(--accent)] mt-0.5">
                      Натисніть для деталей
                    </div>
                  </div>
                ) : (
                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Не брала участі у цьому фільтрі
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)] font-tabular">
            <div>
              Країн на мапі: <strong className="text-[var(--ink)]">{totalCountries}</strong>
              {totalWins > 0 && (
                <>
                  {' '}· Перемог: <strong className="text-[var(--ink)]">{totalWins}</strong>
                </>
              )}
              {' '}· Масштаб: <strong className="text-[var(--ink)]">{zoom.toFixed(1)}×</strong>
              {zoom > 1 && <span className="ml-2 text-[11px]">· Тягніть карту мишею або пальцем</span>}
            </div>
            {unmappedCount > 0 && (
              <div className="text-[11px] text-[var(--warn)]">
                У списку є записи без ISO-коду — уточніть код країни у редакторі сезону.
              </div>
            )}
          </div>
        </div>
      </ScrollReveal>

      {/* Participating Countries Grid with Quick Search */}
      <ScrollReveal>
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold text-[var(--ink)]">
              Країни у вибраному сезоні ({filteredParticipants.length}
              {searchQuery.trim() ? ` з ${sortedParticipants.length}` : ''})
            </h2>
            {sortedParticipants.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Пошук країни або артиста..."
                  className="min-input w-full pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          {sortedParticipants.length === 0 ? (
            <div className="min-card p-6 text-sm text-[var(--ink-muted)]">
              Поки що немає учасників для цього фільтра. Імпортуйте сезони STARVISION у розділі «Адмін → Telegram і сезони».
            </div>
          ) : filteredParticipants.length === 0 ? (
            <div className="min-card p-6 text-sm text-[var(--ink-muted)]">
              За запитом «{searchQuery}» країн не знайдено.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredParticipants.map((c) => {
                const displayPoints =
                  c.totalPoints > 0 ? c.totalPoints : c.currentPoints || 0;
                return (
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
                        {displayPoints}
                      </div>
                      <div className="text-[10px] text-[var(--ink-muted)]">
                        {c.appearances > 0 ? `${c.appearances} сез.` : 'поточн.'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </ScrollReveal>

      {/* Country Detail Modal via Portal */}
      {selected &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 overscroll-none"
            onClick={() => {
              setEditingKey(null);
              setSelectedCode(null);
            }}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="sv-modal-card w-full max-w-xl max-h-[88dvh] overflow-y-auto overscroll-contain min-scroll p-6 space-y-5 sv-view-enter"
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
                    {selected.entries.length + (selected.isCurrent ? 1 : 0)}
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
                    {selected.totalPoints > 0 ? selected.totalPoints : selected.currentPoints || 0}
                  </div>
                  <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Балів</div>
                </div>
              </div>

              {selected.isCurrent && selected.currentArtist && (
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    <span>Заявка поточного сезону</span>
                    {selected.currentRank && (
                      <span className="font-tabular text-[var(--ink)]">
                        #{selected.currentRank} · {selected.currentPoints || 0} б.
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-base font-extrabold text-[var(--ink)]">
                      {selected.currentArtist}
                    </div>
                    <div className="text-sm text-[var(--ink-secondary)]">
                      «{selected.currentSong}»
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <ReactionWall
                      entryKey={`cur_${selected.countryId}`}
                      onSignIn={onSignIn}
                      notify={notify}
                    />
                    <EntryReviewsPanel
                      entryKey={`cur_${selected.countryId}`}
                      title={`${selected.currentArtist || '—'} — «${selected.currentSong || '—'}»`}
                      subtitle={selected.nameUk}
                      onSignIn={onSignIn}
                      notify={notify}
                    />
                  </div>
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
                        <div key={rowKey} className="p-3.5 flex flex-col gap-2">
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

                          <div className="flex flex-wrap items-center gap-1.5">
                            <ReactionWall
                              entryKey={`arch_${entry.archiveId}_${selected.code}`}
                              compact
                              onSignIn={onSignIn}
                              notify={notify}
                            />
                            <EntryReviewsPanel
                              entryKey={`arch_${entry.archiveId}_${selected.code}`}
                              title={`${entry.artist || '—'} — «${entry.songTitle || '—'}»`}
                              subtitle={`${selected.nameUk} · ${entry.title || entry.year}`}
                              compact
                              onSignIn={onSignIn}
                              notify={notify}
                            />
                          </div>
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
