import React, { useEffect, useRef, useState } from 'react';
import {
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations';
import {
  advanceIntervalTick,
  clampSeconds,
  computeTimerProgressPercent,
  createInitialIntervalState,
  formatDurationClock,
  type IntervalState,
  type TimerMode,
} from '../utils/timer';

export interface RestTimerTrigger {
  id: number;
  seconds: number;
  exerciseName: string;
}

interface WorkoutRestTimerProps {
  t: TranslationBundle;
  restRequest: RestTimerTrigger | null;
  autoStartOnLog: boolean;
  onToggleAutoStart: (enabled: boolean) => void;
}

const REST_PRESETS = [45, 60, 90, 120, 180] as const;

function playCueTone(kind: 'finish' | 'phase') {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(kind === 'finish' ? 880 : 660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.26);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 350);
  } catch {
    // Audio playback unavailable in headless or restricted browser context
  }
}

export const WorkoutRestTimer: React.FC<WorkoutRestTimerProps> = ({
  t,
  restRequest,
  autoStartOnLog,
  onToggleAutoStart,
}) => {
  const [mode, setMode] = useState<TimerMode>('rest');
  const [running, setRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Rest countdown state
  const [targetRestSec, setTargetRestSec] = useState(90);
  const [remainingRestSec, setRemainingRestSec] = useState(90);
  const [restCompleted, setRestCompleted] = useState(false);
  const [activeExerciseLabel, setActiveExerciseLabel] = useState<string | null>(null);

  // Interval timer configuration & state
  const [workInputSec, setWorkInputSec] = useState(40);
  const [restInputSec, setRestInputSec] = useState(20);
  const [roundsInput, setRoundsInput] = useState(6);
  const [intervalState, setIntervalState] = useState<IntervalState>(() =>
    createInitialIntervalState({ workSec: 40, restSec: 20, totalRounds: 6 })
  );

  const lastTriggerIdRef = useRef<number | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Respond to external exercise rest trigger
  useEffect(() => {
    if (!restRequest || restRequest.id === lastTriggerIdRef.current) return;
    lastTriggerIdRef.current = restRequest.id;
    const clamped = clampSeconds(restRequest.seconds, 5, 900);
    setMode('rest');
    setTargetRestSec(clamped);
    setRemainingRestSec(clamped);
    setRestCompleted(false);
    setActiveExerciseLabel(restRequest.exerciseName);
    setRunning(true);
  }, [restRequest]);

  // 1-second tick loop
  useEffect(() => {
    if (!running) return;

    const timerId = window.setInterval(() => {
      if (mode === 'rest') {
        setRemainingRestSec((prev) => {
          if (prev <= 1) {
            setRunning(false);
            setRestCompleted(true);
            if (soundEnabledRef.current) {
              playCueTone('finish');
            }
            return 0;
          }
          return prev - 1;
        });
      } else {
        setIntervalState((prev) => {
          const { next, event } = advanceIntervalTick(prev);
          if (event === 'completed') {
            setRunning(false);
            if (soundEnabledRef.current) playCueTone('finish');
          } else if (event === 'phase_work' || event === 'phase_rest') {
            if (soundEnabledRef.current) playCueTone('phase');
          }
          return next;
        });
      }
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [running, mode]);

  const handleModeSwitch = (nextMode: TimerMode) => {
    setRunning(false);
    setMode(nextMode);
  };

  const handleSelectRestPreset = (sec: number) => {
    const clamped = clampSeconds(sec, 5, 900);
    setMode('rest');
    setTargetRestSec(clamped);
    setRemainingRestSec(clamped);
    setRestCompleted(false);
    setActiveExerciseLabel(null);
    setRunning(false);
  };

  const handleAdjustRest = (delta: number) => {
    setRemainingRestSec((prev) => {
      const next = clampSeconds(prev + delta, 5, 900);
      setTargetRestSec((currentTarget) => Math.max(currentTarget, next));
      return next;
    });
    setRestCompleted(false);
  };

  const handleStartOrToggle = () => {
    if (mode === 'rest') {
      if (remainingRestSec <= 0) {
        setRemainingRestSec(targetRestSec);
        setRestCompleted(false);
      }
      setRunning((prev) => !prev);
      return;
    }

    if (intervalState.completed) {
      setIntervalState(
        createInitialIntervalState({
          workSec: workInputSec,
          restSec: restInputSec,
          totalRounds: roundsInput,
        })
      );
      setRunning(true);
      return;
    }

    setRunning((prev) => !prev);
  };

  const handleReset = () => {
    setRunning(false);
    if (mode === 'rest') {
      setRemainingRestSec(targetRestSec);
      setRestCompleted(false);
    } else {
      setIntervalState(
        createInitialIntervalState({
          workSec: workInputSec,
          restSec: restInputSec,
          totalRounds: roundsInput,
        })
      );
    }
  };

  const applyIntervalConfig = (nextWork: number, nextRest: number, nextRounds: number) => {
    setWorkInputSec(nextWork);
    setRestInputSec(nextRest);
    setRoundsInput(nextRounds);
    if (!running) {
      setIntervalState(
        createInitialIntervalState({
          workSec: nextWork,
          restSec: nextRest,
          totalRounds: nextRounds,
        })
      );
    }
  };

  const displaySeconds =
    mode === 'rest' ? remainingRestSec : intervalState.remainingSec;

  const progressTotal =
    mode === 'rest'
      ? targetRestSec
      : intervalState.phase === 'work'
      ? intervalState.workSec
      : Math.max(1, intervalState.restSec);

  const progressPercent =
    mode === 'rest'
      ? computeTimerProgressPercent(remainingRestSec, progressTotal)
      : intervalState.completed
      ? 100
      : computeTimerProgressPercent(intervalState.remainingSec, progressTotal);

  const isCompleted = mode === 'rest' ? restCompleted : intervalState.completed;

  return (
    <section
      aria-label={t.athlete.timer.title}
      data-testid="workout-rest-timer"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4"
    >
      {/* Top Bar: Title + Mode Switcher + Sound Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Timer className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            {t.athlete.timer.title}
          </h3>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <div
            role="group"
            aria-label={t.athlete.timer.title}
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            <button
              type="button"
              aria-pressed={mode === 'rest'}
              onClick={() => handleModeSwitch('rest')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'rest'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.athlete.timer.restTab}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'interval'}
              onClick={() => handleModeSwitch('interval')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'interval'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.athlete.timer.intervalTab}
            </button>
          </div>

          <button
            type="button"
            aria-label={t.athlete.timer.soundLabel}
            aria-pressed={soundEnabled}
            onClick={() => setSoundEnabled((prev) => !prev)}
            className={`p-2 rounded-lg border text-xs transition-colors shrink-0 ${
              soundEnabled
                ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Main Clock + Primary Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
        <div className="space-y-1">
          <div className="flex items-baseline gap-3">
            <span
              data-testid="timer-clock-display"
              className={`text-3xl sm:text-4xl font-bold font-mono-tabular tracking-tight ${
                isCompleted ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {formatDurationClock(displaySeconds)}
            </span>

            {mode === 'interval' && !intervalState.completed && (
              <span
                data-testid="interval-phase-label"
                className={`text-xs font-semibold whitespace-nowrap ${
                  intervalState.phase === 'work'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {intervalState.phase === 'work'
                  ? t.athlete.timer.workPhase
                  : t.athlete.timer.restPhase}{' '}
                ·{' '}
                <span className="font-mono-tabular">
                  {t.athlete.timer.roundLabel} {intervalState.currentRound}/
                  {intervalState.totalRounds}
                </span>
              </span>
            )}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {isCompleted ? (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {mode === 'rest'
                  ? t.athlete.timer.restCompleted
                  : t.athlete.timer.intervalCompleted}
              </span>
            ) : mode === 'rest' && activeExerciseLabel ? (
              <span>
                {t.athlete.timer.activeExercise}:{' '}
                <span className="font-medium text-slate-800 dark:text-slate-200">{activeExerciseLabel}</span>
              </span>
            ) : (
              <span>{t.athlete.timer.customRestHint}</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {mode === 'rest' && (
            <>
              <button
                type="button"
                aria-label="-15s"
                onClick={() => handleAdjustRest(-15)}
                className="px-2.5 py-2 text-xs font-mono-tabular font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Minus className="w-3 h-3" aria-hidden="true" />
                <span>15s</span>
              </button>
              <button
                type="button"
                aria-label="+15s"
                onClick={() => handleAdjustRest(15)}
                className="px-2.5 py-2 text-xs font-mono-tabular font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1 whitespace-nowrap"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>15s</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleStartOrToggle}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              running
                ? 'bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {running ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.athlete.timer.pause}</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {mode === 'rest' && remainingRestSec > 0 && remainingRestSec < targetRestSec
                    ? t.athlete.timer.resume
                    : t.athlete.timer.start}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label={t.athlete.timer.reset}
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.athlete.timer.reset}</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          style={{ width: `${progressPercent}%` }}
          className={`h-full transition-all duration-300 ${
            mode === 'interval' && intervalState.phase === 'rest' && !intervalState.completed
              ? 'bg-amber-500'
              : 'bg-emerald-600'
          }`}
        />
      </div>

      {/* Mode-Specific Controls */}
      {mode === 'rest' ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {REST_PRESETS.map((sec) => {
              const selected = targetRestSec === sec && !activeExerciseLabel;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleSelectRestPreset(sec)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular font-medium rounded-md border transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-600'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {sec}s
                </button>
              );
            })}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoStartOnLog}
              onChange={(e) => onToggleAutoStart(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-600 dark:bg-slate-800 text-emerald-600 focus:ring-emerald-600"
            />
            <span>{t.athlete.timer.autoStartLabel}</span>
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <label
              htmlFor="interval-work-sec"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {t.athlete.timer.workDuration}
            </label>
            <input
              id="interval-work-sec"
              type="number"
              min={5}
              max={600}
              disabled={running}
              value={workInputSec}
              onChange={(e) =>
                applyIntervalConfig(
                  clampSeconds(Number(e.target.value) || 40, 5, 600),
                  restInputSec,
                  roundsInput
                )
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="interval-rest-sec"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {t.athlete.timer.restDuration}
            </label>
            <input
              id="interval-rest-sec"
              type="number"
              min={0}
              max={600}
              disabled={running}
              value={restInputSec}
              onChange={(e) =>
                applyIntervalConfig(
                  workInputSec,
                  clampSeconds(Number(e.target.value) || 0, 0, 600),
                  roundsInput
                )
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-900"
            />
          </div>
          <div>
            <label
              htmlFor="interval-rounds"
              className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
            >
              {t.athlete.timer.rounds}
            </label>
            <input
              id="interval-rounds"
              type="number"
              min={1}
              max={30}
              disabled={running}
              value={roundsInput}
              onChange={(e) =>
                applyIntervalConfig(
                  workInputSec,
                  restInputSec,
                  clampSeconds(Number(e.target.value) || 1, 1, 30)
                )
              }
              className="w-full px-2.5 py-1.5 text-xs font-mono-tabular border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:bg-slate-50 dark:disabled:bg-slate-900"
            />
          </div>
        </div>
      )}
    </section>
  );
};
