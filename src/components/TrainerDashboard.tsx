import React from 'react';
import { ArrowUpRight, Calendar, Dumbbell, MessageSquare, Plus, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildDailyVolumeSeries } from '../utils/analytics';
import { VolumeBarChart } from './Charts';

export const TrainerDashboard: React.FC = () => {
  const {
    profile,
    t,
    clients,
    directory,
    workouts,
    workoutLogs,
    activities,
    setActiveView,
    openChatWithUser,
  } = useApp();

  if (!profile) return null;

  const openWorkoutsCount = workouts.filter((w) => w.status !== 'completed').length;
  const completedCount = workouts.filter((w) => w.status === 'completed').length;
  const completionRate =
    workouts.length > 0 ? Math.round((completedCount / workouts.length) * 100) : 0;
  const totalVolume = Math.round(workoutLogs.reduce((acc, l) => acc + l.volumeKg, 0));
  const series = buildDailyVolumeSeries(workoutLogs, 7);

  // Merge managed clients + athletes appearing in directory linked to trainer
  const activeAthletesCount = Math.max(
    clients.filter((c) => c.status === 'active').length,
    directory.filter((d) => d.role === 'athlete' && d.trainerId === profile.uid).length
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.trainer.welcome}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {profile.displayName} · {profile.specialtyOrGoal || t.roles[profile.role]}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('clients')}
            className="px-4 py-2 text-xs sm:text-sm font-medium bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 rounded-lg transition-colors whitespace-nowrap"
          >
            {t.trainer.addClient}
          </button>
          <button
            type="button"
            onClick={() => setActiveView('workouts')}
            className="px-4 py-2 text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.trainer.createWorkout}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.trainer.activeAthletes}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {activeAthletesCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.trainer.plannedWorkouts}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {openWorkoutsCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.trainer.completionRate}</p>
          <p className="mt-2 text-2xl font-bold text-emerald-700 font-mono-tabular">
            {completionRate} %
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">{t.trainer.weeklyVolume}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
            {totalVolume.toLocaleString('de-DE')} kg
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Volume Chart */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              {t.trainer.volumeChartTitle}
            </h3>
            <span className="text-xs text-slate-500 font-mono-tabular whitespace-nowrap shrink-0">
              {workoutLogs.length} Protokolle
            </span>
          </div>
          <VolumeBarChart data={series} emptyLabel={t.common.noData} />
        </section>

        {/* Activity Feed */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">{t.trainer.activityTitle}</h3>
            <button
              type="button"
              onClick={() => setActiveView('calendar')}
              className="text-xs font-medium text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.nav.calendar}</span>
            </button>
          </div>
          {activities.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">{t.common.noData}</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activities.slice(0, 6).map((act) => (
                <li key={act.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm text-slate-800 leading-snug">{act.summary}</p>
                  <p className="mt-1 text-xs text-slate-400 font-mono-tabular">
                    {new Date(act.createdAt).toLocaleString('de-DE', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Athlete Roster & Upcoming Workouts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{t.trainer.rosterTitle}</span>
            </h3>
            <button
              type="button"
              onClick={() => setActiveView('clients')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1"
            >
              <span>Alle</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {clients.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500">{t.common.noData}</p>
              <button
                type="button"
                onClick={() => setActiveView('clients')}
                className="mt-3 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg"
              >
                {t.trainer.addClient}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {clients.slice(0, 5).map((client) => (
                <div
                  key={client.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{client.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {client.goal} ·{' '}
                      <span className="font-mono-tabular">
                        {client.targetSessionsPerWeek}×/Woche
                      </span>
                    </p>
                  </div>
                  {client.athleteUid && (
                    <button
                      type="button"
                      onClick={() =>
                        openChatWithUser({
                          uid: client.athleteUid!,
                          displayName: client.name,
                          role: 'athlete',
                        })
                      }
                      aria-label={`Nachricht an ${client.name}`}
                      className="p-2 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors shrink-0"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{t.nav.workouts}</span>
            </h3>
            <button
              type="button"
              onClick={() => setActiveView('workouts')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1"
            >
              <span>Verwalten</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {workouts.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500">{t.common.noData}</p>
              <button
                type="button"
                onClick={() => setActiveView('workouts')}
                className="mt-3 px-4 py-2 text-xs font-semibold bg-emerald-600 text-white rounded-lg"
              >
                {t.trainer.createWorkout}
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {workouts.slice(0, 5).map((w) => (
                <div
                  key={w.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{w.title}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {w.athleteName} · {w.muscleGroup} ·{' '}
                      <span className="font-mono-tabular">{w.scheduledDate}</span>
                    </p>
                  </div>
                  <span
                    className={`text-xs font-medium whitespace-nowrap ${
                      w.status === 'completed'
                        ? 'text-emerald-700'
                        : w.status === 'in_progress'
                        ? 'text-amber-700'
                        : 'text-slate-600'
                    }`}
                  >
                    {t.status[w.status]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
