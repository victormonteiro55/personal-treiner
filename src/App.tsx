/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { SidebarLayout } from './components/SidebarLayout';
import { TrainerDashboard } from './components/TrainerDashboard';
import { AthleteDashboard } from './components/AthleteDashboard';
import { WorkoutBuilder } from './components/WorkoutBuilder';
import { ExerciseLibraryView } from './components/ExerciseLibraryView';
import { CalendarView } from './components/CalendarView';
import { ClientsManager } from './components/ClientsManager';
import { MessagesView } from './components/MessagesView';
import { AdminConsole } from './components/AdminConsole';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { NutritionView } from './components/NutritionView';
import { WorkoutTemplatesView } from './components/WorkoutTemplatesView';

const AppContent: React.FC = () => {
  const {
    authReady,
    isRedirectPending,
    authError,
    isPreviewMode,
    profile,
    firebaseUser,
    activeView,
    t,
  } = useApp();

  if (
    !authReady ||
    (isRedirectPending && !authError && !isPreviewMode) ||
    (!profile && firebaseUser && !authError && !isPreviewMode)
  ) {
    const statusLabel =
      (isRedirectPending || (firebaseUser && !authError && !isPreviewMode))
        ? t.auth.signingInStatus
        : t.common.loading;
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-[100dvh] bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center px-6"
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.brand}
          </span>
          <div className="inline-flex items-center gap-2.5 text-sm text-slate-500 dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>{statusLabel}</span>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <AuthScreen />;
  }

  const isAdmin =
    profile.role === 'admin' ||
    (firebaseUser?.email === 'victormonteiroloster@gmail.com' &&
      Boolean(firebaseUser?.emailVerified));
  const isTrainerOrAdmin = profile.role === 'trainer' || isAdmin;

  const renderOverview = () => {
    if (profile.role === 'athlete' && !isAdmin) return <AthleteDashboard />;
    if (isAdmin && profile.role === 'admin') return <AdminConsole />;
    return <TrainerDashboard />;
  };

  const renderView = () => {
    switch (activeView) {
      case 'overview':
        return renderOverview();
      case 'workouts':
        return <WorkoutBuilder />;
      case 'templates':
        return isTrainerOrAdmin ? <WorkoutTemplatesView /> : renderOverview();
      case 'library':
        return <ExerciseLibraryView />;
      case 'nutrition':
        return <NutritionView />;
      case 'calendar':
        return <CalendarView />;
      case 'clients':
        return isTrainerOrAdmin ? <ClientsManager /> : renderOverview();
      case 'messages':
        return <MessagesView />;
      case 'admin':
        return isAdmin ? <AdminConsole /> : renderOverview();
      case 'profile':
        return <ProfileSettingsView />;
      default:
        return renderOverview();
    }
  };

  return <SidebarLayout>{renderView()}</SidebarLayout>;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
