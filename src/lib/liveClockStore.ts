import { useSyncExternalStore } from 'react';
import type { Match } from '../types';

export interface LiveClockSnapshot {
  matchId: string | null;
  duration: number;
  globalDuration: number;
  isRunning: boolean;
  isBreak: boolean;
}

let currentSnapshot: LiveClockSnapshot = {
  matchId: null,
  duration: 0,
  globalDuration: 0,
  isRunning: false,
  isBreak: false,
};

const listeners = new Set<() => void>();
const noopUnsubscribe = () => {};

function notifyListeners() {
  listeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function publishLiveClock(
  matchId: string | null,
  duration: number,
  globalDuration: number,
  isRunning: boolean = false,
  isBreak: boolean = false
): void {
  const safeDuration = Number.isFinite(duration) ? duration : 0;
  const safeGlobal = Number.isFinite(globalDuration) ? globalDuration : 0;
  if (
    currentSnapshot.matchId === matchId &&
    currentSnapshot.duration === safeDuration &&
    currentSnapshot.globalDuration === safeGlobal &&
    currentSnapshot.isRunning === isRunning &&
    currentSnapshot.isBreak === isBreak
  ) {
    return;
  }
  currentSnapshot = {
    matchId,
    duration: safeDuration,
    globalDuration: safeGlobal,
    isRunning,
    isBreak,
  };
  notifyListeners();
}

export function getLiveClockSnapshot(): LiveClockSnapshot {
  return currentSnapshot;
}

export function mergeLiveClockIntoMatch(match: Match | null): Match | null {
  if (!match) return match;
  if (currentSnapshot.matchId !== match.id) return match;
  const nextDuration = Math.max(match.duration || 0, currentSnapshot.duration);
  const nextGlobal = Math.max(match.globalDuration || 0, currentSnapshot.globalDuration);
  if (nextDuration === (match.duration || 0) && nextGlobal === (match.globalDuration || 0)) {
    return match;
  }
  return {
    ...match,
    duration: nextDuration,
    globalDuration: nextGlobal,
  };
}

export function useLiveMatchDuration(
  matchId: string | null | undefined,
  fallbackDuration: number,
  enabled: boolean = true
): number {
  const shouldSubscribe = Boolean(enabled && matchId);

  return useSyncExternalStore(
    (onStoreChange) => {
      if (!shouldSubscribe) return noopUnsubscribe;
      listeners.add(onStoreChange);
      return () => {
        listeners.delete(onStoreChange);
      };
    },
    () => {
      if (!shouldSubscribe) return fallbackDuration;
      if (currentSnapshot.matchId === matchId) {
        return Math.max(fallbackDuration, currentSnapshot.duration);
      }
      return fallbackDuration;
    },
    () => fallbackDuration
  );
}

export function useLiveClockForMatch(
  matchId: string | null | undefined
): LiveClockSnapshot | null {
  const shouldSubscribe = Boolean(matchId);

  return useSyncExternalStore(
    (onStoreChange) => {
      if (!shouldSubscribe) return noopUnsubscribe;
      listeners.add(onStoreChange);
      return () => {
        listeners.delete(onStoreChange);
      };
    },
    () => {
      if (!matchId) return null;
      return currentSnapshot.matchId === matchId ? currentSnapshot : null;
    },
    () => null
  );
}

