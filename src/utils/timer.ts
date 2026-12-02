export type TimerMode = 'rest' | 'interval';
export type IntervalPhase = 'work' | 'rest';

export interface IntervalState {
  phase: IntervalPhase;
  currentRound: number;
  totalRounds: number;
  workSec: number;
  restSec: number;
  remainingSec: number;
  completed: boolean;
}

export type IntervalTickEvent = 'tick' | 'phase_work' | 'phase_rest' | 'completed';

export function clampSeconds(sec: number, min = 5, max = 900): number {
  if (!Number.isFinite(sec)) return min;
  return Math.min(max, Math.max(min, Math.round(sec)));
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeTimerProgressPercent(remainingSec: number, totalSec: number): number {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return 0;
  const clampedRemaining = Math.max(0, Math.min(totalSec, remainingSec));
  return Math.round(((totalSec - clampedRemaining) / totalSec) * 100);
}

export function createInitialIntervalState(params: {
  workSec: number;
  restSec: number;
  totalRounds: number;
}): IntervalState {
  const workSec = clampSeconds(params.workSec, 5, 600);
  const restSec = clampSeconds(params.restSec, 0, 600);
  const totalRounds = clampSeconds(params.totalRounds, 1, 30);
  return {
    phase: 'work',
    currentRound: 1,
    totalRounds,
    workSec,
    restSec,
    remainingSec: workSec,
    completed: false,
  };
}

export function advanceIntervalTick(state: IntervalState): {
  next: IntervalState;
  event: IntervalTickEvent;
} {
  if (state.completed) {
    return { next: state, event: 'completed' };
  }

  if (state.remainingSec > 1) {
    return {
      next: {
        ...state,
        remainingSec: state.remainingSec - 1,
      },
      event: 'tick',
    };
  }

  // Current second hits 0 -> transition
  if (state.phase === 'work') {
    if (state.currentRound >= state.totalRounds) {
      return {
        next: {
          ...state,
          remainingSec: 0,
          completed: true,
        },
        event: 'completed',
      };
    }

    if (state.restSec > 0) {
      return {
        next: {
          ...state,
          phase: 'rest',
          remainingSec: state.restSec,
        },
        event: 'phase_rest',
      };
    }

    return {
      next: {
        ...state,
        phase: 'work',
        currentRound: state.currentRound + 1,
        remainingSec: state.workSec,
      },
      event: 'phase_work',
    };
  }

  // phase === 'rest' -> move to next round work
  return {
    next: {
      ...state,
      phase: 'work',
      currentRound: Math.min(state.totalRounds, state.currentRound + 1),
      remainingSec: state.workSec,
    },
    event: 'phase_work',
  };
}
