import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Plus, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { WorkoutTemplate } from '../types/fitness';
import {
  buildTrainerAthleteOptions,
  computeTemplateCatalogStats,
  filterWorkoutTemplates,
  formatDifficultyLabel,
} from '../utils/templates';
import { AthleteDashboard } from './AthleteDashboard';
import { WorkoutTemplatesPanel } from './WorkoutTemplatesPanel';

export const WorkoutTemplatesView: React.FC = () => {
  const {
    profile,
    language,
    t,
    clients,
    directory,
    workouts,
    workoutTemplates,
    setActiveView,
    sendTemplateToWorkoutBuilder,
  } = useApp();

  const [showForm, setShowForm] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WorkoutTemplate | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<string>('all');

  const tplText = t.trainer.templates;

  const athleteOptions = useMemo(
    () => buildTrainerAthleteOptions(directory, clients, profile),
    [directory, clients, profile]
  );

  const stats = useMemo(
    () => computeTemplateCatalogStats(workoutTemplates),
    [workoutTemplates]
  );

  const filteredCount = useMemo(
    () =>
      filterWorkoutTemplates(workoutTemplates, {
        query: searchQuery,
        level: levelFilter,
      }).length,
    [workoutTemplates, searchQuery, levelFilter]
  );

  if (profile?.role === 'athlete') {
    return <AthleteDashboard focusWorkoutsOnly />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {tplText.templatesTab}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{tplText.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('workouts')}
            className="px-4 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-sm font-medium rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>{tplText.backToWorkouts}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTemplate(null);
              setShowForm(true);
            }}
            className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{tplText.createTemplate}</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{tplText.totalTemplatesLabel}</p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {stats.totalTemplates}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{tplText.totalExercisesLabel}</p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {stats.totalExercises}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{tplText.avgDurationLabel}</p>
          <p className="mt-1 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {stats.avgDurationMin} min
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveView('workouts')}
          className="bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-left transition-colors flex items-center justify-between gap-2"
        >
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{tplText.assignedWorkoutsLabel}</p>
            <p className="mt-1 text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
              {workouts.length}
            </p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Real-time Search & Level Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="templates-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={tplText.searchPlaceholder}
              aria-label={tplText.searchPlaceholder}
              className="w-full pl-9 pr-9 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={tplText.clearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit overflow-x-auto">
            {(['all', 'Anfänger', 'Fortgeschritten', 'Profi'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  levelFilter === lvl
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {lvl === 'all' ? tplText.allLevels : formatDifficultyLabel(lvl, language)}
              </button>
            ))}
          </div>
        </div>

        {(searchQuery.trim().length > 0 || levelFilter !== 'all') && (
          <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {filteredCount} / {workoutTemplates.length} {tplText.matchingCountLabel}
          </p>
        )}
      </div>

      {statusFeedback && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium text-emerald-900 dark:text-emerald-200"
        >
          <span>{statusFeedback}</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveView('workouts')}
              className="font-semibold text-emerald-800 dark:text-emerald-300 underline hover:text-emerald-950 dark:hover:text-emerald-100 whitespace-nowrap"
            >
              {tplText.backToWorkouts}
            </button>
            <button
              type="button"
              onClick={() => setStatusFeedback(null)}
              aria-label={t.common.close}
              className="text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <WorkoutTemplatesPanel
        athleteOptions={athleteOptions}
        showForm={showForm}
        setShowForm={setShowForm}
        editingTemplate={editingTemplate}
        setEditingTemplate={setEditingTemplate}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        levelFilter={levelFilter}
        onLevelFilterChange={setLevelFilter}
        onCustomizeInBuilder={(tpl) => sendTemplateToWorkoutBuilder(tpl)}
        onAssignedSuccess={(msg) => setStatusFeedback(msg)}
      />
    </div>
  );
};
