import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { LogOut, Maximize2, Menu, Minimize2, Moon, Palette, Radio, Search, Sun, X } from 'lucide-react';
import { useFirebase } from './lib/FirebaseContext';
import {
  isInAppBrowser,
  resendVerificationEmail,
  signOutAccount,
} from './lib/firebase';
import { applyCountryFlagGlow } from './lib/contestAwards';
import { useI18n } from './lib/i18n';
import { NotificationItem, NotificationKind } from './shared/types';
import { Notifications } from './components/Notifications';
import { StarVisionLogo } from './components/StarVisionLogo';
import type { AdminSection } from './components/minimal/AdminPanelView';
import type { ExtrasSubTab } from './components/minimal/InteractiveExtrasView';
import { AuthModal } from './components/minimal/AuthModal';
import { FloatingControls } from './components/minimal/FloatingControls';
import { GlobalSearchModal } from './components/minimal/GlobalSearchModal';
import { NotFoundView } from './components/minimal/NotFoundView';
import { NavTab, OverviewView } from './components/minimal/OverviewView';

function isDynamicImportError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk/i.test(
    msg
  );
}

function lazyWithRetry<T extends React.ComponentType<any>>(
  loader: () => Promise<{ default: T }>,
  tabKey?: NavTab
) {
  return lazy(async () => {
    try {
      return await loader();
    } catch (firstErr) {
      await new Promise((r) => setTimeout(r, 200));
      try {
        return await loader();
      } catch (secondErr) {
        await new Promise((r) => setTimeout(r, 450));
        try {
          return await loader();
        } catch (finalErr) {
          if (isDynamicImportError(finalErr) || isDynamicImportError(firstErr)) {
            try {
              const lastReload = Number(window.sessionStorage.getItem('sv_chunk_reload_ts') || '0');
              if (Date.now() - lastReload > 12000) {
                window.sessionStorage.setItem('sv_chunk_reload_ts', String(Date.now()));
                if (tabKey) {
                  window.sessionStorage.setItem('sv_restore_tab', tabKey);
                }
                window.location.reload();
                return await new Promise<{ default: T }>(() => {});
              }
            } catch {
              // ignore sessionStorage errors
            }
          }
          throw finalErr;
        }
      }
    }
  });
}

const loadAdminPanelView = () =>
  import('./components/minimal/AdminPanelView').then((m) => ({ default: m.AdminPanelView }));
const loadArchiveHistoryView = () =>
  import('./components/minimal/ArchiveHistoryView').then((m) => ({ default: m.ArchiveHistoryView }));
const loadCountryHistoriesView = () =>
  import('./components/minimal/CountryHistoriesView').then((m) => ({ default: m.CountryHistoriesView }));
const loadHallOfFameView = () =>
  import('./components/minimal/HallOfFameView').then((m) => ({ default: m.HallOfFameView }));
const loadInteractiveExtrasView = () =>
  import('./components/minimal/InteractiveExtrasView').then((m) => ({ default: m.InteractiveExtrasView }));
const loadLeaderboardView = () =>
  import('./components/minimal/LeaderboardView').then((m) => ({ default: m.LeaderboardView }));
const loadProfilesView = () =>
  import('./components/minimal/ProfilesView').then((m) => ({ default: m.ProfilesView }));
const loadRecordsStatsView = () =>
  import('./components/minimal/RecordsStatsView').then((m) => ({ default: m.RecordsStatsView }));
const loadSeasonsAnalyticsView = () =>
  import('./components/minimal/SeasonsAnalyticsView').then((m) => ({ default: m.SeasonsAnalyticsView }));
const loadTelegramFeedView = () =>
  import('./components/minimal/TelegramFeedView').then((m) => ({ default: m.TelegramFeedView }));
const loadVotingView = () =>
  import('./components/minimal/VotingView').then((m) => ({ default: m.VotingView }));
const loadWorldMapView = () =>
  import('./components/minimal/WorldMapView').then((m) => ({ default: m.WorldMapView }));

const PREFETCH_BY_TAB: Partial<Record<NavTab, () => Promise<unknown>>> = {
  admin: loadAdminPanelView,
  archive: loadArchiveHistoryView,
  countries: loadCountryHistoriesView,
  hall: loadHallOfFameView,
  extras: loadInteractiveExtrasView,
  results: loadLeaderboardView,
  profiles: loadProfilesView,
  records: loadRecordsStatsView,
  seasons: loadSeasonsAnalyticsView,
  telegram: loadTelegramFeedView,
  voting: loadVotingView,
  map: loadWorldMapView,
};

const AdminPanelView = lazyWithRetry(loadAdminPanelView, 'admin');
const ArchiveHistoryView = lazyWithRetry(loadArchiveHistoryView, 'archive');
const CountryHistoriesView = lazyWithRetry(loadCountryHistoriesView, 'countries');
const HallOfFameView = lazyWithRetry(loadHallOfFameView, 'hall');
const InteractiveExtrasView = lazyWithRetry(loadInteractiveExtrasView, 'extras');
const LeaderboardView = lazyWithRetry(loadLeaderboardView, 'results');
const ProfilesView = lazyWithRetry(loadProfilesView, 'profiles');
const RecordsStatsView = lazyWithRetry(loadRecordsStatsView, 'records');
const SeasonsAnalyticsView = lazyWithRetry(loadSeasonsAnalyticsView, 'seasons');
const TelegramFeedView = lazyWithRetry(loadTelegramFeedView, 'telegram');
const VotingView = lazyWithRetry(loadVotingView, 'voting');
const WorldMapView = lazyWithRetry(loadWorldMapView, 'map');

const KNOWN_PATH_TABS: Record<string, NavTab> = {
  home: 'home',
  map: 'map',
  archive: 'archive',
  countries: 'countries',
  profiles: 'profiles',
  records: 'records',
  seasons: 'seasons',
  analytics: 'seasons',
  hall: 'hall',
  winners: 'hall',
  champions: 'hall',
  extras: 'extras',
  telegram: 'telegram',
  news: 'telegram',
  voting: 'voting',
  results: 'results',
  leaderboard: 'results',
  admin: 'admin',
};

function getInitialSegment(): string {
  try {
    const rawPath = (window.location.pathname || '/').replace(/^\/+|\/+$/g, '').toLowerCase();
    const firstSegment = rawPath.split('/')[0] || '';
    if (firstSegment && firstSegment !== 'index.html') return firstSegment;
    return (window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
  } catch {
    return '';
  }
}

function resolveInitialTab(): NavTab {
  try {
    const restored = window.sessionStorage.getItem('sv_restore_tab');
    if (restored) {
      window.sessionStorage.removeItem('sv_restore_tab');
      if (KNOWN_PATH_TABS[restored]) return KNOWN_PATH_TABS[restored];
    }
    const segment = getInitialSegment();
    if (segment && KNOWN_PATH_TABS[segment]) {
      return KNOWN_PATH_TABS[segment];
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('post')) return 'telegram';
    if (params.get('country')) return 'countries';
    if (params.get('profile')) return 'profiles';
    if (params.get('compare')) return 'extras';
  } catch {
    // ignore location parsing errors
  }
  return 'home';
}

export default function App() {
  const {
    authReady,
    user,
    profile,
    isAdmin,
    config,
    themeReady,
    telegramDesign,
    appearance,
    previewAppearance,
    seasonBannerTheme,
    hasLocalThemeOverride,
    userSurfaceMode,
    toggleSurfaceMode,
    syncVerifiedUserProfile,
  } = useFirebase();
  const { t } = useI18n();
  const [is404, setIs404] = useState<boolean>(() => {
    try {
      return (window.location.hash || '') === '#/404';
    } catch {
      return false;
    }
  });
  const [presentationMode, setPresentationMode] = useState(false);
  const [tab, setTab] = useState<NavTab>(() => resolveInitialTab());
  const [extrasSubTab, setExtrasSubTab] = useState<ExtrasSubTab>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('compare')) return 'compare';
    } catch {
      // ignore location parsing errors
    }
    return 'hub';
  });
  const [adminSection, setAdminSection] = useState<AdminSection>('hub');
  const [linkedArchiveId, setLinkedArchiveId] = useState<string | null>(null);
  const [countriesViewTab, setCountriesViewTab] = useState<'participants' | 'order' | 'history' | 'analytics'>('participants');
  const [linkedCountryCode, setLinkedCountryCode] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('country');
      return raw ? raw.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  });
  const [selectedNewsPostId, setSelectedNewsPostId] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('post') || null;
    } catch {
      return null;
    }
  });
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('profile') || null;
    } catch {
      return null;
    }
  });
  const [mobileMenu, setMobileMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [inAppHintDismissed, setInAppHintDismissed] = useState(false);
  const showInAppHint = !user && !inAppHintDismissed && isInAppBrowser();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const seq = useRef(0);
  const pendingScrollTopRef = useRef(false);

  // Warm up lazy section chunks shortly after first paint so switching tabs feels instantaneous
  useEffect(() => {
    if (!authReady || !themeReady) return;
    const timer = window.setTimeout(() => {
      void loadVotingView().catch(() => undefined);
      void loadLeaderboardView().catch(() => undefined);
      void loadCountryHistoriesView().catch(() => undefined);
      void loadRecordsStatsView().catch(() => undefined);
      void loadArchiveHistoryView().catch(() => undefined);
      void loadInteractiveExtrasView().catch(() => undefined);
      void loadTelegramFeedView().catch(() => undefined);
      void loadSeasonsAnalyticsView().catch(() => undefined);
      void loadHallOfFameView().catch(() => undefined);
      void loadWorldMapView().catch(() => undefined);
      void loadProfilesView().catch(() => undefined);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [authReady, themeReady]);

  // Global Ctrl+K / Cmd+K shortcut for instant client-side search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Unified scroll lock for mobile menu ("3 риски") and modal dialogs (prevents background scroll bleed on mobile Chrome)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let locked = false;
    let savedScrollY = 0;

    const lockScroll = () => {
      if (locked) return;
      locked = true;
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      document.documentElement.style.overflow = 'hidden';
      document.documentElement.style.overscrollBehavior = 'none';
      document.body.style.overflow = 'hidden';
      document.body.style.overscrollBehavior = 'none';
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY}px`;
      document.body.style.left = '0';
      document.body.style.right = '0';
      document.body.style.width = '100%';
    };

    const unlockScroll = () => {
      if (!locked) return;
      locked = false;
      const prevBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      document.documentElement.style.overflow = '';
      document.documentElement.style.overscrollBehavior = '';
      document.body.style.overflow = '';
      document.body.style.overscrollBehavior = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      const targetY = pendingScrollTopRef.current ? 0 : savedScrollY;
      pendingScrollTopRef.current = false;
      window.scrollTo(0, targetY);
      window.requestAnimationFrame(() => {
        document.documentElement.style.scrollBehavior = prevBehavior;
      });
    };

    const syncLock = () => {
      if (mobileMenu || document.querySelector('[role="dialog"]')) {
        lockScroll();
      } else {
        unlockScroll();
      }
    };

    syncLock();
    const observer = new MutationObserver(syncLock);
    observer.observe(document.body, { childList: true });

    return () => {
      observer.disconnect();
      unlockScroll();
    };
  }, [mobileMenu]);

  const enteredFullscreenRef = useRef(false);

  // Escape key & browser fullscreenchange exit Presentation Mode cleanly
  useEffect(() => {
    if (!presentationMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPresentationMode(false);
        enteredFullscreenRef.current = false;
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => undefined);
        }
      }
    };
    const onFullscreenChange = () => {
      if (document.fullscreenElement) {
        enteredFullscreenRef.current = true;
      } else if (enteredFullscreenRef.current) {
        enteredFullscreenRef.current = false;
        setPresentationMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [presentationMode]);

  const togglePresentation = useCallback(() => {
    setPresentationMode((prev) => {
      const next = !prev;
      if (next) {
        setMobileMenu(false);
        enteredFullscreenRef.current = false;
        if (document.documentElement.requestFullscreen) {
          document.documentElement
            .requestFullscreen()
            .then(() => {
              enteredFullscreenRef.current = true;
            })
            .catch(() => undefined);
        }
      } else {
        enteredFullscreenRef.current = false;
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => undefined);
        }
      }
      return next;
    });
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((kind: NotificationKind, title: string, message: string) => {
    const id = `n_${Date.now()}_${seq.current++}`;
    setNotifications((prev) => [...prev.slice(-2), { id, kind, title, message }]);
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const handleSignIn = () => {
    setAuthModalOpen(true);
  };

  const handleSignOut = async () => {
    await signOutAccount();
    notify('info', 'Вихід', 'Ви вийшли з акаунта.');
  };

  const navigate = (
    next: NavTab,
    nextExtrasSub?: ExtrasSubTab
  ) => {
    setIs404(false);
    setTab(next);
    if (next === 'extras') {
      setExtrasSubTab(nextExtrasSub ?? 'hub');
    }
    if (next === 'admin') {
      setAdminSection('hub');
    }
    if (next !== 'archive') setLinkedArchiveId(null);
    if (next === 'countries') {
      setCountriesViewTab('participants');
    } else {
      setLinkedCountryCode(null);
    }
    if (next !== 'telegram') {
      setSelectedNewsPostId(null);
    } else if (!nextExtrasSub) {
      setSelectedNewsPostId(null);
    }
    if (next !== 'countries' && next !== 'map') {
      applyCountryFlagGlow(null);
    }
    if (mobileMenu) {
      pendingScrollTopRef.current = true;
      setMobileMenu(false);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openNewsPost = (postId: string) => {
    setIs404(false);
    setSelectedNewsPostId(postId);
    setTab('telegram');
    applyCountryFlagGlow(null);
    if (mobileMenu) {
      pendingScrollTopRef.current = true;
      setMobileMenu(false);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const recoverFrom404 = () => {
    setIs404(false);
    try {
      window.history.replaceState({}, '', '/');
    } catch {
      // ignore history errors
    }
    navigate('home');
  };

  const openArchiveEdition = (archiveId: string) => {
    setLinkedArchiveId(archiveId);
    setTab('archive');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCountriesHistory = () => {
    setIs404(false);
    setLinkedCountryCode(null);
    setCountriesViewTab('history');
    setTab('countries');
    applyCountryFlagGlow(null);
    if (mobileMenu) {
      pendingScrollTopRef.current = true;
      setMobileMenu(false);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openCountry = (countryCode: string) => {
    const clean = countryCode.trim().toUpperCase();
    setIs404(false);
    setLinkedCountryCode(clean && clean !== 'XX' ? clean : null);
    setCountriesViewTab('history');
    setTab('countries');
    applyCountryFlagGlow(null);
    if (mobileMenu) {
      pendingScrollTopRef.current = true;
      setMobileMenu(false);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openAdminSection = (section: AdminSection) => {
    if (!isAdmin) return;
    setAdminSection(section);
    setIs404(false);
    setTab('admin');
    setLinkedArchiveId(null);
    setLinkedCountryCode(null);
    setSelectedNewsPostId(null);
    applyCountryFlagGlow(null);
    if (mobileMenu) {
      pendingScrollTopRef.current = true;
      setMobileMenu(false);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const openProfile = (targetUid: string) => {
    setSelectedProfileUid(targetUid);
    navigate('profiles');
  };

  const navLinks: Array<{
    key: string;
    id: NavTab;
    label: string;
    dot?: boolean;
  }> = [
    { key: 'home', id: 'home', label: t('nav.home') },
    { key: 'map', id: 'map', label: t('nav.map') },
    { key: 'countries', id: 'countries', label: 'Країни' },
    { key: 'profiles', id: 'profiles', label: t('nav.profiles') },
    { key: 'results', id: 'results', label: t('nav.results') },
    { key: 'records', id: 'records', label: t('nav.records') },
    { key: 'archive', id: 'archive', label: t('nav.archive') },
    { key: 'telegram', id: 'telegram', label: t('nav.telegram') },
    { key: 'extras', id: 'extras', label: t('nav.extras') },
    { key: 'voting', id: 'voting', label: t('nav.voting') },
    ...(isAdmin
      ? [{ key: 'admin', id: 'admin' as NavTab, label: t('nav.admin') }]
      : []),
  ];

  const isNavLinkActive = (link: (typeof navLinks)[number]) => link.id === tab;

  const effectiveAppearance = previewAppearance || appearance;
  const seasonBackdropGradient = seasonBannerTheme?.backdropGradient || '';
  const seasonBackdropUrl = seasonBannerTheme?.backdropUrl?.trim() || '';
  const customBgUrl = effectiveAppearance.bgImage?.trim() || '';
  const showSeasonBackdrop = Boolean(seasonBackdropGradient || seasonBackdropUrl);
  const showCustomBackdrop = Boolean(!showSeasonBackdrop && customBgUrl);
  const showTelegramBackdrop = Boolean(
    !showSeasonBackdrop && !showCustomBackdrop && !hasLocalThemeOverride && telegramDesign?.active && telegramDesign.imageUrl
  );

  if (!authReady || !themeReady) {
    return (
      <div className="relative min-h-screen bg-[var(--bg)] flex items-center justify-center p-6 overflow-hidden">
        <div className="sv-ambient-canvas" aria-hidden="true" />
        <div className="relative z-10 text-center space-y-3">
          <StarVisionLogo size="lg" />
          <p className="text-xs text-[var(--ink-muted)]">Завантаження...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)] transition-colors duration-300">
      {/* Single 100lvh fixed backdrop container so Android Chrome URL bar resizing never shifts or re-rasterizes Liquid Glass */}
      <div className="sv-fixed-backdrop" aria-hidden="true">
        {showSeasonBackdrop && (
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              backgroundImage: seasonBackdropUrl
                ? `${seasonBackdropGradient}, url("${seasonBackdropUrl}")`
                : seasonBackdropGradient,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              opacity: seasonBackdropUrl ? 0.52 : 0.9,
            }}
          />
        )}

        {showCustomBackdrop && (
          <div
            className="sv-design-photo sv-design-photo-live"
            style={{
              backgroundImage: `url("${customBgUrl}")`,
              filter: `blur(${effectiveAppearance.bgBlur}px) saturate(125%)`,
              opacity: effectiveAppearance.bgOpacity,
            }}
          />
        )}

        {showTelegramBackdrop && telegramDesign?.imageUrl && (
          <div
            className="sv-design-photo sv-design-photo-live"
            style={{ backgroundImage: `url("${telegramDesign.imageUrl}")` }}
          />
        )}

        <div className="sv-ambient-canvas" />
      </div>

      {/* Fixed top header (remains visible in Presentation Mode with Logo, Exit button & Profile) */}
      <header
        className={`fixed top-0 left-0 right-0 text-white transition-colors duration-150 ${
          mobileMenu && !presentationMode
            ? 'z-50 bg-[#0F172A] border-b border-white/15'
            : 'z-40 sv-glass-bar'
        }`}
      >
        <div className="max-w-[1380px] mx-auto px-3 sm:px-5 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 xl:gap-3">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="cursor-pointer whitespace-nowrap shrink-0 flex items-center py-1"
          >
            <StarVisionLogo size="md" />
          </button>

          {!presentationMode && (
            <nav className="hidden xl:flex items-center gap-1.5 xl:gap-2 2xl:gap-3 text-[11px] 2xl:text-[12px] font-bold min-w-0">
              {navLinks.map((link) => {
                const active = isNavLinkActive(link);
                const prefetch = PREFETCH_BY_TAB[link.id];
                return (
                  <button
                    key={link.key}
                    type="button"
                    onMouseEnter={prefetch ? () => void prefetch().catch(() => undefined) : undefined}
                    onFocus={prefetch ? () => void prefetch().catch(() => undefined) : undefined}
                    onClick={() => navigate(link.id)}
                    className={`whitespace-nowrap shrink-0 cursor-pointer pb-1 border-b-2 transition-all flex items-center gap-1 ${
                      active
                        ? 'text-white border-[var(--accent)]'
                        : 'text-white/75 border-transparent hover:text-white'
                    }`}
                  >
                    <span>{link.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {presentationMode ? (
              <button
                type="button"
                onClick={togglePresentation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white cursor-pointer transition-colors whitespace-nowrap shrink-0"
                title={t('action.exitPresentation')}
                aria-label={t('action.exitPresentation')}
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('action.exitPresentation')}</span>
                <span className="sm:hidden">Вийти</span>
              </button>
            ) : (
              <>
                {/* Global quick search (zero Firestore quota) */}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenu(false);
                    setSearchOpen(true);
                  }}
                  className="inline-flex items-center justify-center p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                  title="Швидкий пошук (Ctrl+K)"
                  aria-label="Швидкий пошук"
                >
                  <Search className="w-4 h-4" />
                </button>

                {/* Presentation / Fullscreen mode */}
                <button
                  type="button"
                  onClick={togglePresentation}
                  className="hidden sm:inline-flex p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                  title={t('action.presentation')}
                  aria-label={t('action.presentation')}
                >
                  <Maximize2 className="w-4 h-4" />
                </button>

                {/* Admin shortcuts: Telegram connection & Design switcher */}
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => openAdminSection('telegram')}
                      className="hidden sm:inline-flex p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                      title="Прив’язка Telegram і сезони (Адмін)"
                      aria-label="Прив’язка Telegram"
                    >
                      <Radio className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openAdminSection('theme')}
                      className="hidden sm:inline-flex p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
                      title="Дизайн сайту (Адмін)"
                      aria-label="Дизайн сайту"
                    >
                      <Palette className="w-4 h-4" />
                    </button>
                  </>
                )}
              </>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => openProfile(user.uid)}
                className="flex items-center gap-2 text-xs text-white hover:text-white/85 cursor-pointer rounded-xl px-1.5 py-1 hover:bg-white/10 transition-colors"
                title="Відкрити мій профіль"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || ''}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full border border-white/30 object-cover"
                  />
                ) : null}
                <span className="hidden sm:inline font-semibold text-white max-w-[110px] truncate">
                  {profile?.nickname || user.displayName || 'Акаунт'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="min-btn-primary px-4 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                Увійти
              </button>
            )}

            {!presentationMode && (
              <button
                type="button"
                onClick={() => setMobileMenu((v) => !v)}
                className="xl:hidden p-1.5 text-white cursor-pointer"
                aria-label="Меню"
              >
                {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>
      </header>

      {!presentationMode && mobileMenu && (
        <div
          className="fixed inset-x-0 top-14 sm:top-16 bottom-0 z-50 xl:hidden bg-[var(--surface)] overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] space-y-1"
          role="dialog"
          aria-modal="true"
          aria-label="Меню навігації"
        >
          <div className="flex items-center justify-end gap-2 pb-2 mb-2 border-b border-[var(--border)]">
            <button
              type="button"
              onClick={togglePresentation}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border)] text-xs font-semibold text-[var(--ink)] cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[var(--accent)]" />
              {t('action.presentation')}
            </button>
          </div>
          {navLinks.map((link) => {
            const active = isNavLinkActive(link);
            return (
              <button
                key={link.key}
                type="button"
                onClick={() => navigate(link.id)}
                className={`block w-full text-left rounded-xl px-3 py-2.5 text-sm font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {link.label}
              </button>
            );
          })}
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setMobileMenu(false);
                  openAdminSection('telegram');
                }}
                className="w-full flex items-center gap-2 text-left rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--accent)] cursor-pointer"
              >
                <Radio className="w-4 h-4" />
                Прив’язка Telegram і сезони
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenu(false);
                  openAdminSection('theme');
                }}
                className="w-full flex items-center gap-2 text-left rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--accent)] cursor-pointer"
              >
                <Palette className="w-4 h-4" />
                Дизайн сайту
              </button>
            </>
          )}
          {user && (
            <div className="pt-2 mt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenu(false);
                  handleSignOut();
                }}
                className="w-full flex items-center gap-2 text-left rounded-xl px-3 py-2.5 text-sm font-semibold text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Вийти з акаунта
              </button>
            </div>
          )}
        </div>
      )}

      <main className={`relative z-20 flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24 ${presentationMode ? 'pb-10' : ''}`}>
        {user && !user.emailVerified && !profile && (
          <div className="mb-4 rounded-2xl border border-[var(--accent)]/50 bg-[var(--surface)]/95 px-4 py-3 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-[var(--ink)] leading-snug">
              Підтвердіть вашу пошту <strong>{user.email}</strong> (перейдіть за посиланням у листі, перевірте також «Спам»), щоб активувати профіль і голосування.
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={verifyingEmail}
                onClick={async () => {
                  setVerifyingEmail(true);
                  try {
                    const ok = await syncVerifiedUserProfile();
                    if (ok) {
                      notify('success', 'Пошту підтверджено!', 'Ваш профіль активовано.');
                    } else {
                      notify('info', 'Ще не підтверджено', 'Перейдіть за посиланням у листі та натисніть ще раз.');
                    }
                  } catch (err) {
                    notify('error', 'Помилка перевірки', err instanceof Error ? err.message : 'Спробуйте ще раз.');
                  } finally {
                    setVerifyingEmail(false);
                  }
                }}
                className="min-btn-primary px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {verifyingEmail ? 'Перевіряємо...' : 'Я підтвердив пошту'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await resendVerificationEmail();
                    notify('success', 'Лист надіслано', 'Перевірте вхідні та папку «Спам».');
                  } catch (err) {
                    notify('error', 'Не вдалося надіслати', err instanceof Error ? err.message : 'Зачекайте хвилину й повторіть.');
                  }
                }}
                className="min-btn-secondary px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Надіслати ще раз
              </button>
            </div>
          </div>
        )}
        {showInAppHint && (
          <div className="mb-4 rounded-2xl border border-[var(--accent)]/40 bg-[var(--surface)]/95 px-4 py-3 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-[var(--ink)] leading-snug">
              Ви відкрили сайт у вбудованому браузері (Telegram / соцмережі). Щоб увійти через Google без помилки{' '}
              <span className="font-semibold">«The requested action is invalid»</span>, відкрийте це посилання у звичайному{' '}
              <strong>Safari</strong> або <strong>Chrome</strong>.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    notify('success', 'Посилання скопійовано', 'Вставте його у звичайний Safari або Chrome, щоб увійти.');
                  } catch {
                    notify('info', 'Скопіюйте вручну', 'Натисніть меню ⋯ і виберіть «Відкрити в Safari / Chrome».');
                  }
                }}
                className="min-btn-primary px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Скопіювати посилання
              </button>
              <button
                type="button"
                onClick={() => setInAppHintDismissed(true)}
                className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                aria-label="Закрити підказку"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        <div
          key={
            is404
              ? 'not-found'
              : tab === 'extras'
                ? `${tab}-${extrasSubTab}`
                : tab
          }
          className="sv-view-enter"
        >
          {is404 ? (
            <NotFoundView contestName={config.contestName} onGoHome={recoverFrom404} />
          ) : (
            <Suspense
              fallback={
                <div className="min-card p-8 text-center text-xs text-[var(--ink-muted)]">
                  Завантаження розділу...
                </div>
              }
            >
              {tab === 'home' && (
                <OverviewView
                  onNavigate={navigate}
                  onOpenNewsPost={openNewsPost}
                  onOpenCountryHistory={openCountriesHistory}
                  onSignIn={handleSignIn}
                  onOpenTheme={() => openAdminSection('theme')}
                  onOpenTelegramAdmin={() => openAdminSection('telegram')}
                  onOpenCountdownSettings={() => openAdminSection('settings')}
                  onOpenFactsAdmin={() => openAdminSection('facts')}
                />
              )}
              {tab === 'telegram' && (
                <TelegramFeedView
                  initialPostId={selectedNewsPostId}
                  onClearInitialPost={() => setSelectedNewsPostId(null)}
                  onBack={() => navigate('home')}
                  notify={notify}
                />
              )}
              {tab === 'map' && (
                <WorldMapView
                  onBack={() => navigate('home')}
                  onOpenArchive={openArchiveEdition}
                  onSignIn={handleSignIn}
                  notify={notify}
                />
              )}
              {tab === 'records' && (
                <RecordsStatsView
                  onBack={() => navigate('home')}
                  onOpenHallOfFame={() => navigate('hall')}
                  notify={notify}
                />
              )}
              {tab === 'seasons' && (
                <SeasonsAnalyticsView
                  onBack={() => navigate('home')}
                  onOpenArchive={openArchiveEdition}
                  onNavigateToArchive={() => navigate('archive')}
                />
              )}
              {tab === 'hall' && (
                <HallOfFameView
                  onBack={() => navigate('home')}
                  onOpenArchive={openArchiveEdition}
                  onOpenCountry={openCountry}
                  onOpenRecords={() => navigate('records')}
                />
              )}
              {tab === 'extras' && (
                <InteractiveExtrasView
                  initialSubTab={extrasSubTab}
                  onBack={() => navigate('home')}
                  onOpenArchive={openArchiveEdition}
                  onOpenProfile={openProfile}
                  onSignIn={handleSignIn}
                  notify={notify}
                />
              )}
              {tab === 'archive' && (
                <ArchiveHistoryView
                  initialArchiveId={linkedArchiveId}
                  onClearInitialArchive={() => setLinkedArchiveId(null)}
                  onBack={() => navigate('home')}
                  notify={notify}
                />
              )}
              {tab === 'countries' && (
                <CountryHistoriesView
                  initialCountryCode={linkedCountryCode}
                  initialViewTab={countriesViewTab}
                  onClearInitialCountry={() => setLinkedCountryCode(null)}
                  onBack={() => navigate('home')}
                  onOpenArchive={openArchiveEdition}
                  onOpenProfile={openProfile}
                  onSignIn={handleSignIn}
                  notify={notify}
                />
              )}
              {tab === 'profiles' && (
                <ProfilesView
                  initialSelectedUid={selectedProfileUid}
                  onClearSelected={() => setSelectedProfileUid(null)}
                  onBack={() => navigate('home')}
                  onSignIn={handleSignIn}
                  notify={notify}
                />
              )}
              {tab === 'voting' && <VotingView onBack={() => navigate('home')} onSignIn={handleSignIn} notify={notify} />}
              {tab === 'results' && <LeaderboardView onBack={() => navigate('home')} notify={notify} />}
              {tab === 'admin' && (
                <AdminPanelView
                  initialSection={adminSection}
                  onBack={() => navigate('home')}
                  onSignIn={handleSignIn}
                  notify={notify}
                />
              )}
            </Suspense>
          )}
        </div>
      </main>

      {!presentationMode && (
      <footer className="relative z-20 sv-glass-footer mt-auto">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
            <StarVisionLogo size="sm" />
            <span>{config.footerText}</span>
            <button
              type="button"
              onClick={toggleSurfaceMode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer transition-colors shrink-0"
              title={userSurfaceMode === 'dark' ? t('action.themeLight') : t('action.themeDark')}
              aria-label={userSurfaceMode === 'dark' ? t('action.themeLight') : t('action.themeDark')}
            >
              {userSurfaceMode === 'dark' ? (
                <Sun className="w-3.5 h-3.5" />
              ) : (
                <Moon className="w-3.5 h-3.5" />
              )}
              <span className="font-semibold">
                {userSurfaceMode === 'dark' ? t('action.themeLight') : t('action.themeDark')}
              </span>
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => openAdminSection('telegram')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                >
                  <Radio className="w-3.5 h-3.5" />
                  Новини
                </button>
                <button
                  type="button"
                  onClick={() => openAdminSection('theme')}
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink)] hover:text-[var(--accent)] cursor-pointer whitespace-nowrap"
                >
                  <Palette className="w-3.5 h-3.5" />
                  Дизайн сайту
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => navigate('archive')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Конкурси
            </button>
            <button
              type="button"
              onClick={() => navigate('countries')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Країни
            </button>
            <button
              type="button"
              onClick={() => navigate('results')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Таблиця
            </button>
            <button
              type="button"
              onClick={() => navigate('hall')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Зала слави
            </button>
            <button
              type="button"
              onClick={() => navigate('records')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Рекорди
            </button>
            <button
              type="button"
              onClick={() => navigate('profiles')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Профілі
            </button>
            <button
              type="button"
              onClick={() => navigate('extras')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Інтерактив
            </button>
            <button
              type="button"
              onClick={() => navigate('voting')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Голосування
            </button>
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--danger)] hover:underline cursor-pointer whitespace-nowrap pl-2 border-l border-[var(--border)]"
                title="Вийти з акаунта"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Вийти</span>
              </button>
            )}
          </div>
        </div>
      </footer>
      )}

      {!mobileMenu && <FloatingControls presentationMode={presentationMode} />}

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onNavigate={(next, sub) => navigate(next, sub)}
        onOpenCountry={openCountry}
        onOpenArchive={openArchiveEdition}
        onOpenNewsPost={openNewsPost}
        onOpenProfile={openProfile}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        notify={notify}
      />
      <Notifications items={notifications} onDismiss={dismissNotification} />
    </div>
  );
}
