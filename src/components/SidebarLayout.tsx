import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckCheck,
  Dumbbell,
  Globe,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  ShieldCheck,
  Sun,
  UserCircle,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { useApp, type ActiveView } from '../context/AppContext';
import type { AppLanguage } from '../types/fitness';
import { countUnreadMessages, countUnreadNotifications } from '../utils/analytics';
import { getIntlLocale } from '../utils/date';
import { getQuotaExceededMessage } from '../utils/firestoreErrors';

export const SidebarLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    profile,
    t,
    language,
    setLanguage,
    theme,
    toggleTheme,
    activeView,
    setActiveView,
    conversations,
    notifications,
    notificationPermission,
    enableBrowserNotifications,
    markAllNotificationsRead,
    openNotificationTarget,
    logout,
    isPreviewMode,
    enterPreviewMode,
    exitPreviewMode,
    quotaExceeded,
    dismissQuotaWarning,
    firebaseUser,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  if (!profile) return null;

  const unreadCount = countUnreadMessages(conversations, profile.uid);
  const unreadNotifCount = countUnreadNotifications(notifications);
  const isAdmin =
    profile.role === 'admin' ||
    (firebaseUser?.email === 'victormonteiroloster@gmail.com' &&
      Boolean(firebaseUser?.emailVerified));
  const locale = getIntlLocale(language);
  const newLabel = language === 'en' ? 'New' : language === 'pt' ? 'Novo' : 'Neu';
  const openMenuLabel =
    language === 'en' ? 'Open menu' : language === 'pt' ? 'Abrir menu' : 'Menü öffnen';
  const mainNavLabel =
    language === 'en'
      ? 'Main navigation'
      : language === 'pt'
      ? 'Navegação principal'
      : 'Hauptnavigation';
  const mobileNavLabel =
    language === 'en'
      ? 'Mobile navigation'
      : language === 'pt'
      ? 'Navegação móvel'
      : 'Mobilnavigation';

  const navItems: {
    id: ActiveView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'overview', label: t.nav.overview, icon: LayoutDashboard },
    { id: 'workouts', label: t.nav.workouts, icon: Dumbbell },
  ];

  if (profile.role === 'trainer' || isAdmin) {
    navItems.push({ id: 'templates', label: t.nav.templates, icon: Layers });
  }

  navItems.push(
    { id: 'library', label: t.nav.library, icon: BookOpen },
    { id: 'nutrition', label: t.nav.nutrition, icon: Utensils },
    { id: 'calendar', label: t.nav.calendar, icon: CalendarDays }
  );

  if (profile.role === 'trainer' || isAdmin) {
    navItems.push({ id: 'clients', label: t.nav.clients, icon: Users });
  }

  navItems.push({
    id: 'messages',
    label: t.nav.messages,
    icon: MessageSquare,
    badge: unreadCount > 0 ? unreadCount : undefined,
  });

  if (isAdmin) {
    navItems.push({ id: 'admin', label: t.nav.admin, icon: ShieldCheck });
  }

  navItems.push({ id: 'profile', label: t.nav.profile, icon: UserCircle });

  const activeNavTitle = navItems.find((n) => n.id === activeView)?.label ?? t.nav.overview;

  const selectView = (view: ActiveView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const isMessagesView = activeView === 'messages';

  return (
    <div
      className={`${
        isMessagesView
          ? 'h-dvh overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible'
          : 'min-h-screen'
      } bg-slate-50 dark:bg-slate-950 flex`}
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-20">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {t.brand}
          </span>
        </div>

        <nav aria-label={mainNavLabel} className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectView(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`font-mono-tabular text-xs font-semibold px-1.5 py-0.5 rounded ${
                      active
                        ? 'bg-emerald-500 dark:bg-white/20 text-white'
                        : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="px-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{profile.displayName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              @{profile.username} · {t.roles[profile.role]}
            </p>
          </div>
          <button
            type="button"
            onClick={() => logout()}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>{t.nav.logout}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-lg font-bold text-slate-900 dark:text-slate-100">{t.brand}</span>
              <button
                type="button"
                aria-label={t.common.close}
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectView(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-3 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-slate-900 dark:bg-emerald-600 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="font-mono-tabular text-xs font-semibold px-1.5 py-0.5 rounded bg-emerald-500 text-white">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => logout()}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>{t.nav.logout}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 lg:pl-64 flex flex-col min-w-0 ${
          isMessagesView ? 'min-h-0 h-full lg:h-auto' : ''
        }`}
      >
        {isPreviewMode && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span>{t.common.previewBanner}</span>
            <button
              type="button"
              onClick={exitPreviewMode}
              className="font-semibold underline hover:text-amber-950 dark:hover:text-amber-100 whitespace-nowrap"
            >
              {t.common.exitPreview}
            </button>
          </div>
        )}

        {quotaExceeded && !isPreviewMode && (
          <div
            role="alert"
            className="bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-900/60 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-900 dark:text-rose-200"
          >
            <span className="flex-1 min-w-[200px] leading-relaxed">
              {getQuotaExceededMessage(language)}
            </span>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => enterPreviewMode(profile.role)}
                className="font-semibold underline hover:text-rose-950 dark:hover:text-rose-100 whitespace-nowrap"
              >
                {language === 'pt'
                  ? 'Usar Modo de Visualização'
                  : language === 'en'
                    ? 'Switch to Preview Mode'
                    : 'Vorschau-Modus nutzen'}
              </button>
              <button
                type="button"
                onClick={dismissQuotaWarning}
                aria-label={t.common.close}
                className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-900/50"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <header className="h-14 lg:h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-10">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label={openMenuLabel}
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">{t.brand}</span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-slate-100 truncate">{activeNavTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0 relative">
            <button
              type="button"
              data-testid="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? t.common.theme.switchToLight : t.common.theme.switchToDark}
              aria-pressed={theme === 'dark'}
              title={theme === 'dark' ? t.common.theme.switchToLight : t.common.theme.switchToDark}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {theme === 'dark' ? t.common.theme.light : t.common.theme.dark}
              </span>
            </button>

            <div className="flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
              <Globe className="w-4 h-4 text-slate-400 dark:text-slate-500" aria-hidden="true" />
              <label htmlFor="header-lang" className="sr-only">
                {t.common.language}
              </label>
              <select
                id="header-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as AppLanguage)}
                className="bg-transparent text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="de" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">DE</option>
                <option value="en" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">EN</option>
                <option value="pt" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">PT</option>
              </select>
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label={t.notifications.title}
                aria-expanded={notifOpen}
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadNotifCount > 0 && (
                  <span
                    data-testid="notification-badge"
                    className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-mono-tabular font-semibold flex items-center justify-center"
                  >
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  role="region"
                  aria-label={t.notifications.title}
                  className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-11 w-[calc(100vw-1.5rem)] sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg z-40 overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {t.notifications.title}
                      </span>
                      {unreadNotifCount > 0 && (
                        <span className="text-xs font-mono-tabular text-emerald-700 dark:text-emerald-400 font-semibold">
                          ({unreadNotifCount})
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={() => markAllNotificationsRead()}
                          className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap"
                        >
                          <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.notifications.markAllRead}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label={t.common.close}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Push Permission Status Bar */}
                  <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600 dark:text-slate-300">
                      {notificationPermission === 'granted'
                        ? t.notifications.pushEnabled
                        : notificationPermission === 'denied'
                        ? t.notifications.pushDenied
                        : notificationPermission === 'unsupported'
                        ? t.notifications.pushUnsupported
                        : t.notifications.settingsTitle}
                    </span>
                    {notificationPermission === 'default' && (
                      <button
                        type="button"
                        onClick={() => enableBrowserNotifications()}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-md whitespace-nowrap"
                      >
                        {t.notifications.enablePush}
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                        {t.notifications.empty}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            openNotificationTarget(n);
                            setNotifOpen(false);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors ${
                            !n.read ? 'bg-emerald-50/40 dark:bg-emerald-950/30' : 'bg-white dark:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                            {!n.read && (
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                {newLabel}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{n.body}</p>
                          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular">
                            {n.senderName} · {new Date(n.createdAt).toLocaleString(locale, {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => selectView('profile')}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>{profile.displayName}</span>
            </button>
          </div>
        </header>

        <main
          className={`flex-1 max-w-7xl w-full mx-auto ${
            isMessagesView
              ? 'min-h-0 flex flex-col p-2.5 sm:p-5 lg:p-8 pb-[4.25rem] lg:pb-8'
              : 'p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8'
          }`}
        >
          <div
            key={activeView}
            className={`animate-view-enter ${
              isMessagesView ? 'flex-1 min-h-0 flex flex-col' : ''
            }`}
          >
            {children}
          </div>
        </main>

        {/* Mobile Bottom Quick Nav (compact <= 56px, well under 15% mobile height cap) */}
        <nav
          aria-label={mobileNavLabel}
          className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 z-20"
        >
          {[
            { id: 'overview' as ActiveView, icon: LayoutDashboard, label: t.nav.overview },
            { id: 'workouts' as ActiveView, icon: Dumbbell, label: language === 'de' ? 'Pläne' : t.nav.workouts },
            { id: 'nutrition' as ActiveView, icon: Utensils, label: t.nav.nutrition },
            { id: 'calendar' as ActiveView, icon: CalendarDays, label: t.nav.calendar },
            { id: 'messages' as ActiveView, icon: MessageSquare, label: t.nav.messages },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectView(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="truncate max-w-[68px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
