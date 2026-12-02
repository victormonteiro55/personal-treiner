/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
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
  const { authReady, profile, firebaseUser, activeView, t } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        {t.common.loading}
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
