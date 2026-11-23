import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { groupWorkoutsByDate } from '../utils/analytics';

const WEEKDAYS_DE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

export const CalendarView: React.FC = () => {
  const { profile, t, workouts, setActiveView } = useApp();
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));

  const grouped = useMemo(() => groupWorkoutsByDate(workouts), [workouts]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('de-DE', {
    month: 'long',
    year: 'numeric',
  });

  // Monday-first grid
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells: Array<{ iso: string; day: number } | null> = [];
  for (let i = 0; i < firstDayOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ iso, day });
  }

  const selectedWorkouts = grouped[selectedDate] ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.nav.calendar}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Monatsübersicht aller geplanten und abgeschlossenen Trainingseinheiten.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Vorheriger Monat"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-semibold text-slate-900 min-w-[160px] text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            aria-label="Nächster Monat"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-2 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
          <div className="grid grid-cols-7 gap-2 mb-2">
            {WEEKDAYS_DE.map((wd) => (
              <div key={wd} className="text-center text-xs font-semibold text-slate-500 py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-20 sm:h-24 rounded-lg bg-slate-50/50" />;
              }
              const dayWorkouts = grouped[cell.iso] ?? [];
              const isSelected = selectedDate === cell.iso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`h-20 sm:h-24 p-2 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-emerald-600 bg-emerald-50/50'
                      : 'border-slate-200 hover:bg-slate-50 bg-white'
                  }`}
                >
                  <span className="text-xs font-mono-tabular font-semibold text-slate-800">
                    {cell.day}
                  </span>
                  <div className="space-y-1 overflow-hidden w-full">
                    {dayWorkouts.slice(0, 2).map((w) => (
                      <div
                        key={w.id}
                        className={`text-[10px] font-medium truncate px-1.5 py-0.5 rounded ${
                          w.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-900'
                            : w.status === 'in_progress'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-slate-100 text-slate-800'
                        }`}
                      >
                        {w.title}
                      </div>
                    ))}
                    {dayWorkouts.length > 2 && (
                      <div className="text-[10px] font-mono-tabular text-slate-500">
                        +{dayWorkouts.length - 2}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 font-mono-tabular">
              {selectedDate}
            </h3>
            {profile?.role === 'trainer' && (
              <button
                type="button"
                onClick={() => setActiveView('workouts')}
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Planen</span>
              </button>
            )}
          </div>

          {selectedWorkouts.length === 0 ? (
            <p className="text-sm text-slate-500 py-6">
              Für dieses Datum sind keine Trainingseinheiten geplant.
            </p>
          ) : (
            <div className="space-y-3">
              {selectedWorkouts.map((w) => (
                <div key={w.id} className="p-4 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{w.title}</p>
                    <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
                      {t.status[w.status]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {w.athleteName} · {w.muscleGroup}
                  </p>
                  <p className="text-xs font-mono-tabular text-slate-600">
                    {w.exercises.length} Übungen
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveView('workouts')}
                    className="text-xs font-medium text-emerald-700 hover:underline"
                  >
                    Einheit öffnen
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
