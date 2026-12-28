import type { SavedMatchSnapshot } from '../types/game';

export const SAVED_MATCH_KEY = 'monopoli-indonesia-saved-match-v1';

export function loadSavedMatch(): SavedMatchSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVED_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedMatchSnapshot>;
    if (
      !parsed ||
      !Array.isArray(parsed.players) ||
      parsed.players.length < 2 ||
      typeof parsed.activePlayerIndex !== 'number' ||
      !parsed.properties ||
      !parsed.gameRules
    ) {
      return null;
    }
    return parsed as SavedMatchSnapshot;
  } catch {
    return null;
  }
}

export function saveMatchSnapshot(snapshot: SavedMatchSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSavedMatch(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SAVED_MATCH_KEY);
  } catch {
    // ignore storage errors
  }
}
