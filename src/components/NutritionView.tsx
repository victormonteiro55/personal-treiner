import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Plus,
  SlidersHorizontal,
  Trash2,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatFirestoreErrorMessage } from '../utils/firestoreErrors';
import type { AppLanguage, MealCategory } from '../types/fitness';
import { getChartThemeTokens } from '../utils/theme';
import { HydrationWidget } from './HydrationWidget';
import { getIntlLocale, getLocalIsoDate, shiftLocalIsoDate } from '../utils/date';
import {
  DEFAULT_NUTRITION_TARGET,
  DEFAULT_WATER_TARGET_ML,
  QUICK_MEAL_TEMPLATES,
  buildNutritionTrendSeries,
  estimateCaloriesFromMacros,
  resolveDailyNutritionTarget,
  summarizeDailyNutrition,
  type NutritionTrendPoint,
} from '../utils/nutrition';
import {
  validateNutritionEntryPayload,
  validateNutritionTargetPayload,
} from '../utils/validators';

const NUTRITION_EXTRA_COPY: Record<
  AppLanguage,
  {
    prevDay: string;
    nextDay: string;
    entrySingular: string;
    entryPlural: string;
    macroBasis: string;
    saveTargetsError: string;
    saveMealError: string;
    deleteMealError: string;
  }
> = {
  de: {
    prevDay: 'Vorheriger Tag',
    nextDay: 'Nächster Tag',
    entrySingular: 'Eintrag',
    entryPlural: 'Einträge',
    macroBasis: 'Makro-Basis (P / C / F)',
    saveTargetsError: 'Ziele konnten nicht gespeichert werden.',
    saveMealError: 'Speichern fehlgeschlagen.',
    deleteMealError: 'Eintrag konnte nicht gelöscht werden.',
  },
  en: {
    prevDay: 'Previous day',
    nextDay: 'Next day',
    entrySingular: 'entry',
    entryPlural: 'entries',
    macroBasis: 'Macro basis (P / C / F)',
    saveTargetsError: 'Could not save nutrition targets.',
    saveMealError: 'Failed to save meal.',
    deleteMealError: 'Could not delete meal entry.',
  },
  pt: {
    prevDay: 'Dia anterior',
    nextDay: 'Próximo dia',
    entrySingular: 'registro',
    entryPlural: 'registros',
    macroBasis: 'Base de macros (P / C / G)',
    saveTargetsError: 'Não foi possível salvar as metas.',
    saveMealError: 'Não foi possível salvar a refeição.',
    deleteMealError: 'Não foi possível excluir a refeição.',
  },
};

interface TrendTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: NutritionTrendPoint }>;
  actualLabel: string;
  targetLabel: string;
  trainingLabel: string;
  restLabel: string;
  locale: string;
}

const NutritionTrendTooltip: React.FC<TrendTooltipProps> = ({
  active,
  payload,
  actualLabel,
  targetLabel,
  trainingLabel,
  restLabel,
  locale,
}) => {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0]?.payload;
  if (!pt) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-sm px-3 py-2 text-xs space-y-1">
      <div className="flex items-center justify-between gap-4">
        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">{pt.date}</span>
        <span
          className={`font-medium ${
            pt.isTrainingDay ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {pt.isTrainingDay ? trainingLabel : restLabel}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-600 dark:text-slate-400">{actualLabel}</span>
        <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
          {pt.calories.toLocaleString(locale)} kcal
        </span>
      </div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-slate-600 dark:text-slate-400">{targetLabel}</span>
        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
          {pt.targetCalories.toLocaleString(locale)} kcal
        </span>
      </div>
      <div className="pt-1 border-t border-slate-100 dark:border-slate-800 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
        P {pt.proteinG}g · C {pt.carbsG}g · F {pt.fatG}g
      </div>
    </div>
  );
};

export const NutritionView: React.FC = () => {
  const {
    profile,
    language,
    theme,
    t,
    clients,
    directory,
    workouts,
    nutritionLogs,
    nutritionTargets,
    waterLogs,
    addNutritionLog,
    removeNutritionLog,
    saveNutritionTarget,
    addWaterLog,
    removeWaterLog,
  } = useApp();

  const chartTokens = useMemo(() => getChartThemeTokens(theme), [theme]);
  const locale = getIntlLocale(language);
  const extra = NUTRITION_EXTRA_COPY[language];
  const todayIso = useMemo(() => getLocalIsoDate(), []);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);

  const isTrainerOrAdmin = profile?.role === 'trainer' || profile?.role === 'admin';

  // Build selectable athlete options for trainers/admins
  const athleteOptions = useMemo(() => {
    if (!profile) return [];
    if (!isTrainerOrAdmin) {
      return [{ uid: profile.uid, name: profile.displayName, trainerId: profile.trainerId }];
    }

    const map = new Map<string, { uid: string; name: string; trainerId?: string }>();
    for (const c of clients) {
      if (c.athleteUid) {
        map.set(c.athleteUid, {
          uid: c.athleteUid,
          name: c.name,
          trainerId: c.trainerId,
        });
      }
    }
    for (const d of directory) {
      if (d.role === 'athlete' && (profile.role === 'admin' || d.trainerId === profile.uid)) {
        if (!map.has(d.uid)) {
          map.set(d.uid, { uid: d.uid, name: d.displayName, trainerId: d.trainerId });
        }
      }
    }
    for (const w of workouts) {
      if (!map.has(w.athleteId)) {
        map.set(w.athleteId, {
          uid: w.athleteId,
          name: w.athleteName,
          trainerId: w.trainerId,
        });
      }
    }
    return Array.from(map.values());
  }, [profile, isTrainerOrAdmin, clients, directory, workouts]);

  const [selectedAthleteId, setSelectedAthleteId] = useState<string>(
    () => athleteOptions[0]?.uid ?? ''
  );

  useEffect(() => {
    if (!profile) return;
    if (!isTrainerOrAdmin) {
      setSelectedAthleteId(profile.uid);
      return;
    }
    if (
      athleteOptions.length > 0 &&
      !athleteOptions.some((a) => a.uid === selectedAthleteId)
    ) {
      setSelectedAthleteId(athleteOptions[0].uid);
    }
  }, [profile, isTrainerOrAdmin, athleteOptions, selectedAthleteId]);

  const activeAthleteId = isTrainerOrAdmin ? selectedAthleteId : profile?.uid ?? '';
  const activeAthleteMeta = athleteOptions.find((a) => a.uid === activeAthleteId);

  const athleteWorkouts = useMemo(
    () => workouts.filter((w) => w.athleteId === activeAthleteId),
    [workouts, activeAthleteId]
  );

  const athleteLogs = useMemo(
    () => nutritionLogs.filter((l) => l.athleteId === activeAthleteId),
    [nutritionLogs, activeAthleteId]
  );

  const dayLogs = useMemo(
    () => athleteLogs.filter((l) => l.loggedDate === selectedDate),
    [athleteLogs, selectedDate]
  );

  const athleteWaterLogs = useMemo(
    () => waterLogs.filter((l) => l.athleteId === activeAthleteId),
    [waterLogs, activeAthleteId]
  );

  const savedTarget = useMemo(
    () => nutritionTargets.find((item) => item.athleteId === activeAthleteId) ?? null,
    [nutritionTargets, activeAthleteId]
  );

  const resolvedTarget = useMemo(
    () => resolveDailyNutritionTarget(savedTarget, athleteWorkouts, selectedDate),
    [savedTarget, athleteWorkouts, selectedDate]
  );

  const summary = useMemo(
    () => summarizeDailyNutrition(athleteLogs, selectedDate, resolvedTarget),
    [athleteLogs, selectedDate, resolvedTarget]
  );

  const trendSeries = useMemo(
    () => buildNutritionTrendSeries(athleteLogs, athleteWorkouts, savedTarget, 7),
    [athleteLogs, athleteWorkouts, savedTarget]
  );

  // Add Meal Form State
  const [mealType, setMealType] = useState<MealCategory>('lunch');
  const [foodName, setFoodName] = useState('');
  const [proteinG, setProteinG] = useState<string>('35');
  const [carbsG, setCarbsG] = useState<string>('50');
  const [fatG, setFatG] = useState<string>('12');
  const [calories, setCalories] = useState<string>('448');
  const [autoCalcCalories, setAutoCalcCalories] = useState<boolean>(true);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savingMeal, setSavingMeal] = useState(false);

  // Targets Editor State
  const [editingTargets, setEditingTargets] = useState(false);
  const [targetBaseKcal, setTargetBaseKcal] = useState<string>(
    String(savedTarget?.dailyCalories ?? DEFAULT_NUTRITION_TARGET.dailyCalories)
  );
  const [targetBonusKcal, setTargetBonusKcal] = useState<string>(
    String(
      savedTarget?.trainingDayBonusCalories ??
        DEFAULT_NUTRITION_TARGET.trainingDayBonusCalories
    )
  );
  const [targetProtein, setTargetProtein] = useState<string>(
    String(savedTarget?.proteinG ?? DEFAULT_NUTRITION_TARGET.proteinG)
  );
  const [targetCarbs, setTargetCarbs] = useState<string>(
    String(savedTarget?.carbsG ?? DEFAULT_NUTRITION_TARGET.carbsG)
  );
  const [targetFat, setTargetFat] = useState<string>(
    String(savedTarget?.fatG ?? DEFAULT_NUTRITION_TARGET.fatG)
  );
  const [targetWaterMl, setTargetWaterMl] = useState<string>(
    String(savedTarget?.waterTargetMl ?? DEFAULT_WATER_TARGET_ML)
  );
  const [targetError, setTargetError] = useState<string | null>(null);
  const [savingTargets, setSavingTargets] = useState(false);

  useEffect(() => {
    setTargetBaseKcal(
      String(savedTarget?.dailyCalories ?? DEFAULT_NUTRITION_TARGET.dailyCalories)
    );
    setTargetBonusKcal(
      String(
        savedTarget?.trainingDayBonusCalories ??
          DEFAULT_NUTRITION_TARGET.trainingDayBonusCalories
      )
    );
    setTargetProtein(String(savedTarget?.proteinG ?? DEFAULT_NUTRITION_TARGET.proteinG));
    setTargetCarbs(String(savedTarget?.carbsG ?? DEFAULT_NUTRITION_TARGET.carbsG));
    setTargetFat(String(savedTarget?.fatG ?? DEFAULT_NUTRITION_TARGET.fatG));
    setTargetWaterMl(String(savedTarget?.waterTargetMl ?? DEFAULT_WATER_TARGET_ML));
  }, [savedTarget, activeAthleteId]);

  useEffect(() => {
    if (!autoCalcCalories) return;
    const kcal = estimateCaloriesFromMacros(
      Number(proteinG) || 0,
      Number(carbsG) || 0,
      Number(fatG) || 0
    );
    setCalories(String(kcal));
  }, [autoCalcCalories, proteinG, carbsG, fatG]);

  if (!profile) return null;

  const canLogMeals = !isTrainerOrAdmin || activeAthleteId === profile.uid;

  const applyTemplate = (tplId: string) => {
    const tpl = QUICK_MEAL_TEMPLATES.find((item) => item.id === tplId);
    if (!tpl) return;
    setMealType(tpl.mealType);
    setFoodName(tpl.foodName);
    setProteinG(String(tpl.proteinG));
    setCarbsG(String(tpl.carbsG));
    setFatG(String(tpl.fatG));
    setCalories(String(tpl.calories));
    setFormError(null);
  };

  const handleAddMeal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const payload = {
      loggedDate: selectedDate,
      mealType,
      foodName: foodName.trim(),
      calories: Number(calories) || 0,
      proteinG: Number(proteinG) || 0,
      carbsG: Number(carbsG) || 0,
      fatG: Number(fatG) || 0,
      notes: notes.trim() || undefined,
    };

    const validationErr = validateNutritionEntryPayload(payload, language);
    if (validationErr) {
      setFormError(validationErr);
      return;
    }

    setSavingMeal(true);
    try {
      await addNutritionLog(payload);
      setFoodName('');
      setNotes('');
    } catch (err) {
      setFormError(formatFirestoreErrorMessage(err, language, extra.saveMealError));
    } finally {
      setSavingMeal(false);
    }
  };

  const handleDeleteMeal = async (logId: string) => {
    setFormError(null);
    try {
      await removeNutritionLog(logId);
    } catch (err) {
      setFormError(formatFirestoreErrorMessage(err, language, extra.deleteMealError));
    }
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAthleteId) return;
    setTargetError(null);

    const payload = {
      dailyCalories: Number(targetBaseKcal) || 0,
      trainingDayBonusCalories: Number(targetBonusKcal) || 0,
      proteinG: Number(targetProtein) || 0,
      carbsG: Number(targetCarbs) || 0,
      fatG: Number(targetFat) || 0,
      waterTargetMl: Number(targetWaterMl) || DEFAULT_WATER_TARGET_ML,
    };

    const err = validateNutritionTargetPayload(payload, language);
    if (err) {
      setTargetError(err);
      return;
    }

    setSavingTargets(true);
    try {
      await saveNutritionTarget({
        athleteId: activeAthleteId,
        trainerId:
          activeAthleteMeta?.trainerId ??
          (profile.role === 'trainer' ? profile.uid : profile.trainerId),
        ...payload,
      });
      setEditingTargets(false);
    } catch (saveErr) {
      setTargetError(formatFirestoreErrorMessage(saveErr, language, extra.saveTargetsError));
    } finally {
      setSavingTargets(false);
    }
  };

  const barWidth = (pct: number) => `${Math.min(100, Math.max(0, pct))}%`;

  const statusTone =
    summary.alignmentStatus === 'on_track'
      ? 'text-emerald-700 dark:text-emerald-400'
      : summary.alignmentStatus === 'over_target'
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-slate-600 dark:text-slate-400';

  return (
    <div className="space-y-8">
      {/* Page Header + Athlete/Date Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t.nutrition.title}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t.nutrition.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isTrainerOrAdmin && athleteOptions.length > 0 && (
            <div className="flex items-center gap-2">
              <label
                htmlFor="nutrition-athlete-select"
                className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
              >
                {t.nutrition.athleteSelectorLabel}
              </label>
              <select
                id="nutrition-athlete-select"
                value={activeAthleteId}
                onChange={(e) => setSelectedAthleteId(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-600"
              >
                {athleteOptions.map((a) => (
                  <option key={a.uid} value={a.uid}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-1 gap-1">
            <button
              type="button"
              aria-label={extra.prevDay}
              onClick={() => setSelectedDate((prev) => shiftLocalIsoDate(prev, -1))}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-1.5 px-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <label htmlFor="nutrition-date" className="sr-only">
                {t.nutrition.dateLabel}
              </label>
              <input
                id="nutrition-date"
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="text-xs sm:text-sm font-mono-tabular font-medium text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="button"
              aria-label={extra.nextDay}
              onClick={() => setSelectedDate((prev) => shiftLocalIsoDate(prev, 1))}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {!activeAthleteId ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {t.nutrition.noAthleteSelected}
        </div>
      ) : (
        <>
          {/* Training Plan Alignment Banner */}
          <section
            data-testid="training-alignment-banner"
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  resolvedTarget.isTrainingDay
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Dumbbell className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {resolvedTarget.isTrainingDay
                      ? t.nutrition.trainingDayBadge
                      : t.nutrition.restDayBadge}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">·</span>
                  <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    {selectedDate}
                  </span>
                  {resolvedTarget.isTrainingDay &&
                    resolvedTarget.workoutTitles.length > 0 && (
                      <>
                        <span className="text-slate-300 dark:text-slate-600">·</span>
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          {resolvedTarget.workoutTitles.join(', ')}
                        </span>
                      </>
                    )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {resolvedTarget.isTrainingDay
                    ? `${t.nutrition.trainingDayHint} (+${resolvedTarget.trainingDayBonusCalories} kcal)`
                    : t.nutrition.restDayHint}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-left sm:text-right">
                <p className={`text-xs font-semibold ${statusTone}`}>
                  {t.nutrition.statusLabels[summary.alignmentStatus]}
                </p>
                <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                  {summary.remainingCalories >= 0
                    ? `${t.nutrition.remainingLabel}: ${summary.remainingCalories.toLocaleString(locale)} kcal`
                    : `${t.nutrition.overLabel}: +${Math.abs(summary.remainingCalories).toLocaleString(locale)} kcal`}
                </p>
              </div>
            </div>
          </section>

          {/* Daily Calorie & Macro KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.nutrition.caloriesLabel}
                </p>
                <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                  {summary.caloriePercent}%
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                {summary.calories.toLocaleString(locale)}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {' '}
                  / {resolvedTarget.effectiveCalories.toLocaleString(locale)} kcal
                </span>
              </p>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  style={{ width: barWidth(summary.caloriePercent) }}
                  className={`h-full transition-all duration-200 ${
                    summary.caloriePercent > 110 ? 'bg-amber-600' : 'bg-emerald-600'
                  }`}
                />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.nutrition.proteinLabel}
                </p>
                <span className="text-xs font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                  {summary.proteinPercent}%
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                {summary.proteinG}g
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {' '}
                  / {resolvedTarget.proteinG}g
                </span>
              </p>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  style={{ width: barWidth(summary.proteinPercent) }}
                  className="h-full bg-emerald-600 transition-all duration-200"
                />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t.nutrition.carbsLabel}
                </p>
                <span className="text-xs font-mono-tabular font-semibold text-slate-700 dark:text-slate-300">
                  {summary.carbsPercent}%
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                {summary.carbsG}g
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {' '}
                  / {resolvedTarget.carbsG}g
                </span>
              </p>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  style={{ width: barWidth(summary.carbsPercent) }}
                  className="h-full bg-slate-800 dark:bg-slate-300 transition-all duration-200"
                />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t.nutrition.fatLabel}</p>
                <span className="text-xs font-mono-tabular font-semibold text-amber-700 dark:text-amber-400">
                  {summary.fatPercent}%
                </span>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-mono-tabular">
                {summary.fatG}g
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                  {' '}
                  / {resolvedTarget.fatG}g
                </span>
              </p>
              <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  style={{ width: barWidth(summary.fatPercent) }}
                  className="h-full bg-amber-600 transition-all duration-200"
                />
              </div>
            </div>
          </section>

          {/* Daily Water Intake & Weekly Hydration Summary */}
          <HydrationWidget
            selectedDate={selectedDate}
            waterLogs={athleteWaterLogs}
            workouts={athleteWorkouts}
            nutritionTarget={savedTarget}
            canLog={canLogMeals}
            onAddWater={addWaterLog}
            onRemoveWater={removeWaterLog}
            onSelectDate={setSelectedDate}
          />

          {/* Main Grid: Trend + Log Table (Left) | Meal Form + Targets Config (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-6">
              {/* 7-Day Calorie Alignment Chart */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t.nutrition.trendChartTitle}
                  </h3>
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="w-2.5 h-2.5 rounded-xs bg-emerald-600 dark:bg-emerald-500 inline-block"
                        aria-hidden="true"
                      />
                      <span>{t.nutrition.actualCalories}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <span
                        className="w-3 h-0 border-t-2 border-dashed border-slate-900 dark:border-slate-100 inline-block"
                        aria-hidden="true"
                      />
                      <span>{t.nutrition.targetCaloriesLine}</span>
                    </span>
                  </div>
                </div>

                <div className="h-56 w-full min-w-0" data-testid="nutrition-trend-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={trendSeries}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTokens.gridStroke} />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: chartTokens.axisTickFill, fontSize: 11 }}
                        dy={6}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: chartTokens.axisTickFill, fontSize: 11 }}
                        width={50}
                      />
                      <Tooltip
                        content={
                          <NutritionTrendTooltip
                            actualLabel={t.nutrition.actualCalories}
                            targetLabel={t.nutrition.targetCaloriesLine}
                            trainingLabel={t.nutrition.trainingDayBadge}
                            restLabel={t.nutrition.restDayBadge}
                            locale={locale}
                          />
                        }
                      />
                      <Bar
                        dataKey="calories"
                        fill={chartTokens.accentBarFill}
                        radius={[4, 4, 0, 0]}
                        maxBarSize={36}
                        animationDuration={200}
                      />
                      <Line
                        type="stepAfter"
                        dataKey="targetCalories"
                        stroke={chartTokens.primaryLineStroke}
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 2.5, fill: chartTokens.primaryLineStroke }}
                        animationDuration={200}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </section>

              {/* Daily Meal Log Table */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Utensils className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {t.nutrition.mealsLogTitle} ·{' '}
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400 text-sm">
                        {selectedDate}
                      </span>
                    </h3>
                  </div>
                  <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    {dayLogs.length} {dayLogs.length === 1 ? extra.entrySingular : extra.entryPlural}
                  </span>
                </div>

                {dayLogs.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    {t.nutrition.emptyDay}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                          <th className="py-2 font-medium">{t.nutrition.mealTypeLabel}</th>
                          <th className="py-2 font-medium">{t.nutrition.foodNameLabel}</th>
                          <th className="py-2 font-medium text-right">kcal</th>
                          <th className="py-2 font-medium text-right">P / C / F (g)</th>
                          {canLogMeals && <th className="py-2 w-8" />}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dayLogs.map((entry) => (
                          <tr key={entry.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                            <td className="py-3 pr-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {t.nutrition.mealTypes[entry.mealType]}
                            </td>
                            <td className="py-3 pr-3">
                              <p className="font-medium text-slate-900 dark:text-slate-100">{entry.foodName}</p>
                              {entry.notes && (
                                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {entry.notes}
                                </p>
                              )}
                            </td>
                            <td className="py-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {entry.calories.toLocaleString(locale)}
                            </td>
                            <td className="py-3 text-right font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {entry.proteinG} / {entry.carbsG} / {entry.fatG}
                            </td>
                            {canLogMeals && (
                              <td className="py-3 pl-2 text-right">
                                <button
                                  type="button"
                                  aria-label={`${t.common.delete}: ${entry.foodName}`}
                                  onClick={() => handleDeleteMeal(entry.id)}
                                  className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            {/* Right Column: Add Meal + Targets & Macro Split */}
            <div className="lg:col-span-5 space-y-6">
              {canLogMeals && (
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {t.nutrition.addMealTitle}
                  </h3>

                  {/* Quick Meal Templates */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {t.nutrition.quickTemplatesLabel}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_MEAL_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl.id)}
                          className="px-2.5 py-1 text-[11px] font-medium bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md transition-colors text-left"
                        >
                          {tpl.foodName.split(' mit ')[0].split(' & ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <form onSubmit={handleAddMeal} noValidate className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="nutrition-meal-type"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          {t.nutrition.mealTypeLabel}
                        </label>
                        <select
                          id="nutrition-meal-type"
                          value={mealType}
                          onChange={(e) => setMealType(e.target.value as MealCategory)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        >
                          <option value="breakfast">{t.nutrition.mealTypes.breakfast}</option>
                          <option value="lunch">{t.nutrition.mealTypes.lunch}</option>
                          <option value="dinner">{t.nutrition.mealTypes.dinner}</option>
                          <option value="pre_post_workout">
                            {t.nutrition.mealTypes.pre_post_workout}
                          </option>
                          <option value="snack">{t.nutrition.mealTypes.snack}</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="nutrition-calories"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          {t.nutrition.caloriesLabel} (kcal)
                        </label>
                        <input
                          id="nutrition-calories"
                          type="number"
                          min={0}
                          max={10000}
                          disabled={autoCalcCalories}
                          value={calories}
                          onChange={(e) => setCalories(e.target.value)}
                          className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-900 disabled:text-slate-600 dark:disabled:text-slate-400"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="nutrition-food-name"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        {t.nutrition.foodNameLabel}
                      </label>
                      <input
                        id="nutrition-food-name"
                        type="text"
                        required
                        maxLength={120}
                        value={foodName}
                        onChange={(e) => setFoodName(e.target.value)}
                        placeholder={t.nutrition.foodNamePlaceholder}
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label
                          htmlFor="nutrition-protein"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          {t.nutrition.proteinLabel} (g)
                        </label>
                        <input
                          id="nutrition-protein"
                          type="number"
                          min={0}
                          max={1000}
                          step="0.5"
                          value={proteinG}
                          onChange={(e) => setProteinG(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="nutrition-carbs"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          {t.nutrition.carbsLabel} (g)
                        </label>
                        <input
                          id="nutrition-carbs"
                          type="number"
                          min={0}
                          max={1500}
                          step="0.5"
                          value={carbsG}
                          onChange={(e) => setCarbsG(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="nutrition-fat"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          {t.nutrition.fatLabel} (g)
                        </label>
                        <input
                          id="nutrition-fat"
                          type="number"
                          min={0}
                          max={1000}
                          step="0.5"
                          value={fatG}
                          onChange={(e) => setFatG(e.target.value)}
                          className="w-full px-2.5 py-2 text-sm font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCalcCalories}
                        onChange={(e) => setAutoCalcCalories(e.target.checked)}
                        className="rounded border-slate-300 dark:border-slate-600 dark:bg-slate-900 text-emerald-600 focus:ring-emerald-600"
                      />
                      <span>{t.nutrition.autoCalcKcal}</span>
                    </label>

                    <div>
                      <label
                        htmlFor="nutrition-notes"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        {t.nutrition.notesLabel}
                      </label>
                      <input
                        id="nutrition-notes"
                        type="text"
                        maxLength={300}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={t.nutrition.notesPlaceholder}
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-lg"
                      />
                    </div>

                    {formError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{formError}</p>}

                    <button
                      type="submit"
                      disabled={savingMeal}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>{t.nutrition.addMealBtn}</span>
                    </button>
                  </form>
                </section>
              )}

              {/* Macro Split + Targets Configuration */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.nutrition.macroSplitTitle}
                  </h3>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
                    {summary.macroSplit.proteinPct > 0 && (
                      <div
                        style={{ width: `${summary.macroSplit.proteinPct}%` }}
                        className="bg-emerald-600 h-full"
                      />
                    )}
                    {summary.macroSplit.carbsPct > 0 && (
                      <div
                        style={{ width: `${summary.macroSplit.carbsPct}%` }}
                        className="bg-slate-800 dark:bg-slate-300 h-full"
                      />
                    )}
                    {summary.macroSplit.fatPct > 0 && (
                      <div
                        style={{ width: `${summary.macroSplit.fatPct}%` }}
                        className="bg-amber-500 h-full"
                      />
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
                    <span>
                      {t.nutrition.proteinLabel}: {summary.macroSplit.proteinPct}%
                    </span>
                    <span>
                      {t.nutrition.carbsLabel}: {summary.macroSplit.carbsPct}%
                    </span>
                    <span>
                      {t.nutrition.fatLabel}: {summary.macroSplit.fatPct}%
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {t.nutrition.targetsTitle}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setEditingTargets((prev) => !prev)}
                      className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {editingTargets ? t.common.cancel : t.nutrition.editTargetsBtn}
                      </span>
                    </button>
                  </div>

                  {!editingTargets ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                      <div className="py-1.5 border-b border-slate-100 dark:border-slate-800 flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">{t.nutrition.restDayBadge}</span>
                        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                          {resolvedTarget.baseCalories} kcal
                        </span>
                      </div>
                      <div className="py-1.5 border-b border-slate-100 dark:border-slate-800 flex justify-between gap-2">
                        <span className="text-slate-500 dark:text-slate-400">{t.nutrition.trainingDayBadge}</span>
                        <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                          +{resolvedTarget.trainingDayBonusCalories} kcal
                        </span>
                      </div>
                      <div className="py-1.5 flex justify-between gap-2 sm:col-span-2">
                        <span className="text-slate-500 dark:text-slate-400">{extra.macroBasis}</span>
                        <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                          {savedTarget?.proteinG ?? DEFAULT_NUTRITION_TARGET.proteinG}g ·{' '}
                          {savedTarget?.carbsG ?? DEFAULT_NUTRITION_TARGET.carbsG}g ·{' '}
                          {savedTarget?.fatG ?? DEFAULT_NUTRITION_TARGET.fatG}g
                        </span>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSaveTargets} noValidate className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="target-base-kcal"
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                          >
                            {t.nutrition.baseCaloriesLabel}
                          </label>
                          <input
                            id="target-base-kcal"
                            type="number"
                            min={800}
                            max={8000}
                            value={targetBaseKcal}
                            onChange={(e) => setTargetBaseKcal(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="target-bonus-kcal"
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                          >
                            {t.nutrition.trainingBonusLabel}
                          </label>
                          <input
                            id="target-bonus-kcal"
                            type="number"
                            min={0}
                            max={2000}
                            value={targetBonusKcal}
                            onChange={(e) => setTargetBonusKcal(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label
                            htmlFor="target-protein"
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                          >
                            {t.nutrition.proteinLabel} (g)
                          </label>
                          <input
                            id="target-protein"
                            type="number"
                            min={0}
                            max={1000}
                            value={targetProtein}
                            onChange={(e) => setTargetProtein(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="target-carbs"
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                          >
                            {t.nutrition.carbsLabel} (g)
                          </label>
                          <input
                            id="target-carbs"
                            type="number"
                            min={0}
                            max={1500}
                            value={targetCarbs}
                            onChange={(e) => setTargetCarbs(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="target-fat"
                            className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                          >
                            {t.nutrition.fatLabel} (g)
                          </label>
                          <input
                            id="target-fat"
                            type="number"
                            min={0}
                            max={1000}
                            value={targetFat}
                            onChange={(e) => setTargetFat(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="target-water-ml"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                        >
                          {t.nutrition.waterTargetLabel}
                        </label>
                        <input
                          id="target-water-ml"
                          type="number"
                          min={1000}
                          max={8000}
                          step={100}
                          value={targetWaterMl}
                          onChange={(e) => setTargetWaterMl(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs font-mono-tabular bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg"
                        />
                      </div>
                      {targetError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{targetError}</p>}
                      <button
                        type="submit"
                        disabled={savingTargets}
                        className="w-full py-2 px-3 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors"
                      >
                        {t.nutrition.saveTargetsBtn}
                      </button>
                    </form>
                  )}
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
