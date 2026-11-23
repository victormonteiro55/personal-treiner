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

const AppContent: React.FC = () => {
  const { authReady, profile, activeView, t } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        {t.common.loading}
      </div>
    );
  }

  if (!profile) {
    return <AuthScreen />;
  }

  const renderView = () => {
    switch (activeView) {
      case 'overview':
        if (profile.role === 'athlete') return <AthleteDashboard />;
        if (profile.role === 'admin') return <AdminConsole />;
        return <TrainerDashboard />;
      case 'workouts':
        return <WorkoutBuilder />;
      case 'library':
        return <ExerciseLibraryView />;
      case 'calendar':
        return <CalendarView />;
      case 'clients':
        return <ClientsManager />;
      case 'messages':
        return <MessagesView />;
      case 'admin':
        return <AdminConsole />;
      case 'profile':
        return <ProfileSettingsView />;
      default:
        return <TrainerDashboard />;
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
