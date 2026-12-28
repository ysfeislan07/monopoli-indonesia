// Inline Web Worker timer so game loops, auto-roll, Auto Pilot, and Bot AI
// continue running at full speed even when the browser tab is in the background.

interface TimerEntry {
  callback: () => void;
  isInterval: boolean;
}

const WORKER_SOURCE = `
  const timers = new Map();
  self.onmessage = (e) => {
    const { cmd, id, delay } = e.data;
    if (cmd === 'setTimeout') {
      const handle = setTimeout(() => {
        timers.delete(id);
        self.postMessage({ id });
      }, delay);
      timers.set(id, { handle, isInterval: false });
    } else if (cmd === 'clearTimeout') {
      const entry = timers.get(id);
      if (entry) {
        clearTimeout(entry.handle);
        timers.delete(id);
      }
    } else if (cmd === 'setInterval') {
      const handle = setInterval(() => {
        self.postMessage({ id });
      }, delay);
      timers.set(id, { handle, isInterval: true });
    } else if (cmd === 'clearInterval') {
      const entry = timers.get(id);
      if (entry) {
        clearInterval(entry.handle);
        timers.delete(id);
      }
    }
  };
`;

let worker: Worker | null = null;
let nextId = 1;
const entries = new Map<number, TimerEntry>();
const fallbackIds = new Map<number, number>();

function getWorker(): Worker | null {
  if (worker) return worker;
  if (
    typeof window === 'undefined' ||
    typeof Worker === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL === 'undefined'
  ) {
    return null;
  }
  try {
    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = (e: MessageEvent<{ id: number }>) => {
      const entry = entries.get(e.data.id);
      if (!entry) return;
      if (!entry.isInterval) {
        entries.delete(e.data.id);
      }
      entry.callback();
    };
    return worker;
  } catch {
    return null;
  }
}

export function bgSetTimeout(callback: () => void, delay: number): number {
  const id = nextId++;
  const w = getWorker();
  if (w) {
    entries.set(id, { callback, isInterval: false });
    w.postMessage({ cmd: 'setTimeout', id, delay });
  } else {
    const nativeId = window.setTimeout(() => {
      fallbackIds.delete(id);
      callback();
    }, delay);
    fallbackIds.set(id, nativeId);
  }
  return id;
}

export function bgClearTimeout(id: number): void {
  const w = getWorker();
  if (w && entries.has(id)) {
    entries.delete(id);
    w.postMessage({ cmd: 'clearTimeout', id });
    return;
  }
  const nativeId = fallbackIds.get(id);
  if (nativeId !== undefined) {
    window.clearTimeout(nativeId);
    fallbackIds.delete(id);
  }
}

export function bgSetInterval(callback: () => void, delay: number): number {
  const id = nextId++;
  const w = getWorker();
  if (w) {
    entries.set(id, { callback, isInterval: true });
    w.postMessage({ cmd: 'setInterval', id, delay });
  } else {
    const nativeId = window.setInterval(callback, delay);
    fallbackIds.set(id, nativeId);
  }
  return id;
}

export function bgClearInterval(id: number): void {
  const w = getWorker();
  if (w && entries.has(id)) {
    entries.delete(id);
    w.postMessage({ cmd: 'clearInterval', id });
    return;
  }
  const nativeId = fallbackIds.get(id);
  if (nativeId !== undefined) {
    window.clearInterval(nativeId);
    fallbackIds.delete(id);
  }
}
