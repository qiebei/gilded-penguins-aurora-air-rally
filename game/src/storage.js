// Saved progress in localStorage: unlocked courses, best result per course, chosen livery and
// difficulty, flight count and mute. Reads tolerate a missing or corrupt record.
import { SAVE_KEY } from './config.js';

export function defaultSave() {
  return { unlocked: 1, best: [null, null, null], paint: 0, difficulty: 1, flights: 0, muted: false };
}

export function loadSave() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return defaultSave();
    const save = { ...defaultSave(), ...raw };
    save.best = [0, 1, 2].map((i) => (raw.best && raw.best[i]) || null);
    save.unlocked = Math.max(1, Math.min(3, save.unlocked | 0));
    return save;
  } catch {
    return defaultSave();
  }
}

export function writeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Private mode or storage full: progress simply is not kept.
  }
}

const RANK = { gold: 3, silver: 2, bronze: 1, none: 0 };

/** Fold a finished race into the save; returns true when it is a new best time. */
export function recordResult(save, courseIndex, result) {
  save.flights += 1;
  save.unlocked = Math.max(save.unlocked, Math.min(3, courseIndex + 2));
  const prev = save.best[courseIndex];
  const better = !prev || result.total < prev.time;
  save.best[courseIndex] = {
    time: better ? result.total : prev.time,
    score: Math.max(prev ? prev.score : 0, result.score),
    medal: !prev || RANK[result.medal] > RANK[prev.medal] ? result.medal : prev.medal,
  };
  return better;
}
