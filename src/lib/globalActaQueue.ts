export type ActaQueuePriority = 'priority' | 'background';

export interface GlobalActaQueueTask {
  dedupKey: string;
  priority: ActaQueuePriority;
  run: (shouldAbort: () => boolean) => Promise<{
    throttled?: boolean;
    circuitOpen?: boolean;
    retryAfterMs?: number;
  } | void>;
  shouldAbort?: () => boolean;
}

export interface GlobalActaQueueSnapshot {
  pendingPriority: number;
  pendingBackground: number;
  inFlight: number;
  completed: number;
  failed: number;
}

const MAX_CONCURRENCY = 2;
const BASE_DELAY_MS = 260;
const MAX_BACKOFF_MS = 5000;
const MAX_CIRCUIT_HITS = 4;

const priorityQueue: GlobalActaQueueTask[] = [];
const backgroundQueue: GlobalActaQueueTask[] = [];
const activeOrQueuedKeys = new Set<string>();

let inFlightCount = 0;
let completedCount = 0;
let failedCount = 0;
let currentDelayMs = BASE_DELAY_MS;
let consecutiveCircuitHits = 0;
let isDraining = false;

const listeners = new Set<(snapshot: GlobalActaQueueSnapshot) => void>();

function emitSnapshot() {
  if (listeners.size === 0) return;
  const snap = getGlobalActaQueueSnapshot();
  listeners.forEach(fn => {
    try {
      fn(snap);
    } catch {}
  });
}

export function getGlobalActaQueueSnapshot(): GlobalActaQueueSnapshot {
  return {
    pendingPriority: priorityQueue.length,
    pendingBackground: backgroundQueue.length,
    inFlight: inFlightCount,
    completed: completedCount,
    failed: failedCount,
  };
}

export function subscribeGlobalActaQueue(fn: (snapshot: GlobalActaQueueSnapshot) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function nextTask(): GlobalActaQueueTask | undefined {
  if (priorityQueue.length > 0) return priorityQueue.shift();
  if (backgroundQueue.length > 0) return backgroundQueue.shift();
  return undefined;
}

async function drainQueue() {
  if (isDraining) return;
  isDraining = true;

  try {
    while (priorityQueue.length > 0 || backgroundQueue.length > 0) {
      if (consecutiveCircuitHits >= MAX_CIRCUIT_HITS) {
        // Cool down instead of slamming FCF while circuit is open; stop if only background remains
        if (priorityQueue.length === 0) {
          backgroundQueue.splice(0).forEach(t => activeOrQueuedKeys.delete(t.dedupKey));
          emitSnapshot();
          break;
        }
        await new Promise(r => setTimeout(r, 4000));
        consecutiveCircuitHits = 0;
      }

      const batch: GlobalActaQueueTask[] = [];
      while (batch.length < MAX_CONCURRENCY) {
        const task = nextTask();
        if (!task) break;
        if (task.shouldAbort && task.shouldAbort()) {
          activeOrQueuedKeys.delete(task.dedupKey);
          continue;
        }
        batch.push(task);
      }

      if (batch.length === 0) break;

      inFlightCount += batch.length;
      emitSnapshot();

      const results = await Promise.allSettled(
        batch.map(async task => {
          const abortFn = task.shouldAbort || (() => false);
          try {
            return await task.run(abortFn);
          } finally {
            activeOrQueuedKeys.delete(task.dedupKey);
          }
        })
      );

      inFlightCount = Math.max(0, inFlightCount - batch.length);

      let sawThrottle = false;
      let maxRetryAfterMs = 0;

      results.forEach(r => {
        if (r.status === 'fulfilled') {
          completedCount++;
          const sig = r.value;
          if (sig && (sig.throttled || sig.circuitOpen)) {
            sawThrottle = true;
            if (sig.circuitOpen) consecutiveCircuitHits++;
            else consecutiveCircuitHits = 0;
            if (sig.retryAfterMs && sig.retryAfterMs > maxRetryAfterMs) {
              maxRetryAfterMs = sig.retryAfterMs;
            }
          } else {
            consecutiveCircuitHits = 0;
          }
        } else {
          failedCount++;
        }
      });

      if (sawThrottle) {
        currentDelayMs = Math.min(MAX_BACKOFF_MS, Math.max(900, Math.round(currentDelayMs * 1.8)));
      } else if (currentDelayMs > BASE_DELAY_MS) {
        currentDelayMs = Math.max(BASE_DELAY_MS, Math.round(currentDelayMs * 0.75));
      }

      emitSnapshot();

      if (priorityQueue.length > 0 || backgroundQueue.length > 0) {
        const waitMs = sawThrottle && maxRetryAfterMs > 0
          ? Math.min(6000, Math.max(currentDelayMs, maxRetryAfterMs))
          : currentDelayMs;
        if (waitMs > 0) {
          await new Promise(r => setTimeout(r, waitMs));
        }
      }
    }
  } finally {
    isDraining = false;
    emitSnapshot();
  }
}

export function enqueueGlobalActaTasks(tasks: GlobalActaQueueTask[]): number {
  let added = 0;
  for (const task of tasks) {
    if (!task.dedupKey || activeOrQueuedKeys.has(task.dedupKey)) continue;
    activeOrQueuedKeys.add(task.dedupKey);
    if (task.priority === 'priority') priorityQueue.push(task);
    else backgroundQueue.push(task);
    added++;
  }
  if (added > 0) {
    emitSnapshot();
    void drainQueue();
  }
  return added;
}
