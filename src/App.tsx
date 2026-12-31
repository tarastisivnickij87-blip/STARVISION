import { useCallback, useEffect, useRef, useState } from 'react';
import { LogOut, Maximize2, Menu, Moon, Palette, Radio, Sun, X } from 'lucide-react';
import { useFirebase } from './lib/FirebaseContext';
import { signInWithGoogle, signOutAccount } from './lib/firebase';
import { applyCountryFlagGlow } from './lib/contestAwards';
import { useI18n } from './lib/i18n';
import { NotificationItem, NotificationKind } from './shared/types';
import { Notifications } from './components/Notifications';
import { StarVisionLogo } from './components/StarVisionLogo';
import { AdminPanelView, AdminSection } from './components/minimal/AdminPanelView';
import { ArchiveHistoryView } from './components/minimal/ArchiveHistoryView';
import { ChatsView } from './components/minimal/ChatsView';
import { ComplaintsView } from './components/minimal/ComplaintsView';
import { CountryHistoriesView } from './components/minimal/CountryHistoriesView';
import { FloatingControls } from './components/minimal/FloatingControls';
import { ExtrasSubTab, InteractiveExtrasView } from './components/minimal/InteractiveExtrasView';
import { LeaderboardView } from './components/minimal/LeaderboardView';
import { NotFoundView } from './components/minimal/NotFoundView';
import { NavTab, OverviewView } from './components/minimal/OverviewView';
import { ProfilesView } from './components/minimal/ProfilesView';
import { RecordsStatsView } from './components/minimal/RecordsStatsView';
import { TelegramFeedView } from './components/minimal/TelegramFeedView';
import { VotingView } from './components/minimal/VotingView';
import { WorldMapView } from './components/minimal/WorldMapView';

export default function App() {
  const {
    authReady,
    user,
    profile,
    isAdmin,
    config,
    newComplaintsCount,
    telegramDesign,
    appearance,
    previewAppearance,
    seasonBannerTheme,
    hasLocalThemeOverride,
    userSurfaceMode,
    toggleSurfaceMode,
  } = useFirebase();
  const { t } = useI18n();
  const [is404, setIs404] = useState<boolean>(() => {
    const p = window.location.pathname || '/';
    const h = window.location.hash || '';
    return (p !== '/' && p !== '/index.html') || h === '#/404';
  });
  const [presentationMode, setPresentationMode] = useState(false);
  const [tab, setTab] = useState<NavTab>('home');
  const [extrasSubTab, setExtrasSubTab] = useState<ExtrasSubTab>('duplicates');
  const [adminSection, setAdminSection] = useState<AdminSection>('users');
  const [linkedArchiveId, setLinkedArchiveId] = useState<string | null>(null);
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const seq = useRef(0);

  // Fix double-scrolling when mobile menu ("3 риски") is open
  useEffect(() => {
    if (!mobileMenu) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = 'hidden';
    document.body.style.overscrollBehavior = 'contain';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [mobileMenu]);

  // Global scroll lock whenever any modal dialog is open (prevents background scroll bleed on mobile)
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
      document.documentElement.style.overflow = '';
      document.documentElement.style.overscrollBehavior = '';
      document.body.style.overflow = '';
      document.body.style.overscrollBehavior = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.left = '';
      document.body.style.right = '';
      document.body.style.width = '';
      window.scrollTo({ top: savedScrollY, behavior: 'instant' as ScrollBehavior });
    };

    const syncLock = () => {
      if (document.querySelector('[role="dialog"]')) {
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
  }, []);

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

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      notify('success', 'Вхід виконано', 'Ваш акаунт успішно підключено.');
    } catch (err) {
      notify(
        'error',
        'Помилка входу',
        err instanceof Error ? err.message : 'Не вдалося увійти через Google.'
      );
    }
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
    if (next === 'extras' && nextExtrasSub) {
      setExtrasSubTab(nextExtrasSub);
    }
    if (next !== 'archive') setLinkedArchiveId(null);
    if (next !== 'countries' && next !== 'map') {
      applyCountryFlagGlow(null);
    }
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const openAdminSection = (section: AdminSection) => {
    if (!isAdmin) return;
    setAdminSection(section);
    navigate('admin');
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
    { key: 'chats', id: 'chats', label: t('nav.chats') },
    { key: 'complaints', id: 'complaints', label: t('nav.complaints') },
    ...(isAdmin
      ? [{ key: 'admin', id: 'admin' as NavTab, label: t('nav.admin'), dot: newComplaintsCount > 0 }]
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

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center p-6">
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
      {/* Lightweight static season banner palette backdrop (zero blur/decode lag) */}
      {showSeasonBackdrop && (
        <div
          className="fixed inset-0 z-0 pointer-events-none transition-opacity duration-300"
          style={{
            backgroundImage: seasonBackdropUrl
              ? `${seasonBackdropGradient}, url("${seasonBackdropUrl}")`
              : seasonBackdropGradient,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            opacity: seasonBackdropUrl ? 0.52 : 0.9,
          }}
          aria-hidden="true"
        />
      )}

      {/* Custom admin background photo (saved globally in Firestore) */}
      {showCustomBackdrop && (
        <div
          className="sv-design-photo sv-design-photo-live"
          style={{
            backgroundImage: `url("${customBgUrl}")`,
            filter: `blur(${effectiveAppearance.bgBlur}px) saturate(125%)`,
            opacity: effectiveAppearance.bgOpacity,
          }}
          aria-hidden="true"
        />
      )}

      {/* Fallback blurred /new Design background layer when set in Telegram */}
      {showTelegramBackdrop && telegramDesign?.imageUrl && (
        <div
          className="sv-design-photo sv-design-photo-live"
          style={{ backgroundImage: `url("${telegramDesign.imageUrl}")` }}
          aria-hidden="true"
        />
      )}

      {/* Ambient gradient canvas refracted by Liquid Glass surfaces */}
      <div className="sv-ambient-canvas" aria-hidden="true">
        <span className="sv-ambient-stream" />
      </div>

      {/* Strict 3-zone single-row Liquid Glass header (hidden in Presentation Mode) */}
      {!presentationMode && (
      <header className="sticky top-0 z-40 sv-glass-bar">
        <div className="max-w-[1380px] mx-auto px-3 sm:px-5 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 xl:gap-3">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="cursor-pointer whitespace-nowrap shrink-0 flex items-center"
          >
            <StarVisionLogo size="md" />
          </button>

          <nav className="hidden xl:flex items-center gap-1.5 xl:gap-2 2xl:gap-3 text-[11px] 2xl:text-[12px] font-bold min-w-0">
            {navLinks.map((link) => {
              const active = isNavLinkActive(link);
              return (
                <button
                  key={link.key}
                  type="button"
                  onClick={() => navigate(link.id)}
                  className={`whitespace-nowrap shrink-0 cursor-pointer pb-1 border-b-2 transition-all flex items-center gap-1 ${
                    active
                      ? 'text-[var(--ink)] border-[var(--accent)]'
                      : 'text-[var(--ink-muted)] border-transparent hover:text-[var(--ink)]'
                  }`}
                >
                  <span>{link.label}</span>
                  {link.dot && (
                    <span className="font-tabular text-[11px] font-bold text-[var(--danger)]">
                      ({newComplaintsCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Light / Dark surface toggle */}
            <button
              type="button"
              onClick={toggleSurfaceMode}
              className="p-2 rounded-xl text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
              title={userSurfaceMode === 'dark' ? t('action.themeLight') : t('action.themeDark')}
              aria-label={userSurfaceMode === 'dark' ? t('action.themeLight') : t('action.themeDark')}
            >
              {userSurfaceMode === 'dark' ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            {/* Presentation / Fullscreen mode */}
            <button
              type="button"
              onClick={togglePresentation}
              className="hidden sm:inline-flex p-2 rounded-xl text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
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
                  className="hidden sm:inline-flex p-2 rounded-xl text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
                  title="Прив’язка Telegram і сезони (Адмін)"
                  aria-label="Прив’язка Telegram"
                >
                  <Radio className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAdminSection('theme')}
                  className="hidden sm:inline-flex p-2 rounded-xl text-[var(--ink-muted)] hover:text-[var(--accent)] hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
                  title="Дизайн сайту (Адмін)"
                  aria-label="Дизайн сайту"
                >
                  <Palette className="w-4 h-4" />
                </button>
              </>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => openProfile(user.uid)}
                className="flex items-center gap-2 text-xs hover:text-[var(--accent)] cursor-pointer rounded-xl px-1.5 py-1 transition-colors"
                title="Відкрити мій профіль"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || ''}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full border border-[var(--border-strong)] object-cover"
                  />
                ) : null}
                <span className="hidden sm:inline font-semibold text-[var(--ink)] max-w-[110px] truncate">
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

            <button
              type="button"
              onClick={() => setMobileMenu((v) => !v)}
              className="xl:hidden p-1.5 text-[var(--ink)] cursor-pointer"
              aria-label="Меню"
            >
              {mobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <div className="xl:hidden border-t border-[var(--border)] bg-[var(--glass-bg-strong)] backdrop-blur-xl px-4 py-3 space-y-1 max-h-[calc(100dvh-3.75rem)] overflow-y-auto overscroll-contain">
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
                  className={`block w-full text-left rounded-xl px-3 py-2 text-sm font-semibold cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--surface-muted)] text-[var(--ink)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {link.label}
                  {link.dot ? ` (${newComplaintsCount})` : ''}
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
                  className="w-full flex items-center gap-2 text-left rounded-xl px-3 py-2 text-sm font-semibold text-[var(--accent)] cursor-pointer"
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
                  className="w-full flex items-center gap-2 text-left rounded-xl px-3 py-2 text-sm font-semibold text-[var(--accent)] cursor-pointer"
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
                  className="w-full flex items-center gap-2 text-left rounded-xl px-3 py-2 text-sm font-semibold text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Вийти з акаунта
                </button>
              </div>
            )}
          </div>
        )}
      </header>
      )}

      <main className={`relative z-20 flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 ${presentationMode ? 'pt-4 pb-10' : 'pt-6 sm:pt-8'}`}>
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
            <>
          {tab === 'home' && (
            <OverviewView
              onNavigate={navigate}
              onSignIn={handleSignIn}
              onOpenTheme={() => openAdminSection('theme')}
              onOpenTelegramAdmin={() => openAdminSection('telegram')}
              onOpenCountdownSettings={() => openAdminSection('settings')}
            />
          )}
          {tab === 'telegram' && <TelegramFeedView notify={notify} />}
          {tab === 'map' && (
            <WorldMapView
              onOpenArchive={openArchiveEdition}
              onSignIn={handleSignIn}
              notify={notify}
            />
          )}
          {tab === 'records' && <RecordsStatsView notify={notify} />}
          {tab === 'extras' && (
            <InteractiveExtrasView
              initialSubTab={extrasSubTab}
              onSignIn={handleSignIn}
              notify={notify}
            />
          )}
          {tab === 'archive' && (
            <ArchiveHistoryView
              initialArchiveId={linkedArchiveId}
              onClearInitialArchive={() => setLinkedArchiveId(null)}
              notify={notify}
            />
          )}
          {tab === 'countries' && (
            <CountryHistoriesView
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
              onSignIn={handleSignIn}
              notify={notify}
            />
          )}
          {tab === 'chats' && (
            <ChatsView onSignIn={handleSignIn} onOpenProfile={openProfile} notify={notify} />
          )}
          {tab === 'voting' && <VotingView onSignIn={handleSignIn} notify={notify} />}
          {tab === 'results' && <LeaderboardView notify={notify} />}
          {tab === 'complaints' && (
            <ComplaintsView
              onSignIn={handleSignIn}
              onOpenAdminComplaints={() => openAdminSection('complaints')}
              notify={notify}
            />
          )}
          {tab === 'admin' && (
            <AdminPanelView
              initialSection={adminSection}
              onSignIn={handleSignIn}
              notify={notify}
            />
          )}
            </>
          )}
        </div>
      </main>

      {!presentationMode && (
      <footer className="relative z-20 sv-glass-footer mt-auto">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--ink-muted)]">
          <div className="flex items-center gap-3">
            <StarVisionLogo size="sm" />
            <span>{config.footerText}</span>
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
              onClick={() => navigate('profiles')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Люди
            </button>
            <button
              type="button"
              onClick={() => navigate('complaints')}
              className="hover:text-[var(--ink)] cursor-pointer"
            >
              Скарги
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

      <FloatingControls
        items={navLinks.map((l) => ({ id: l.key, label: l.label }))}
        activeTab={tab}
        onSelectTab={(key) => {
          const found = navLinks.find((l) => l.key === key);
          if (found) navigate(found.id);
        }}
        presentationMode={presentationMode}
        onTogglePresentation={togglePresentation}
      />

      <Notifications items={notifications} onDismiss={dismissNotification} />
    </div>
  );
}
