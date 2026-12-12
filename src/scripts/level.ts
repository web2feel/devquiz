import { parseLevel, type Level } from '../lib/levels.ts';

const KEY = 'sdq_level';

/** A valid ?level= wins, then a valid stored choice, else Senior. */
export function resolveLevel(search: string, stored: string | null): Level {
  const q = new URLSearchParams(search).get('level');
  if (q === 'mid' || q === 'senior') return q;
  return parseLevel(stored);
}

export function getLevel(): Level {
  let stored: string | null = null;
  try { stored = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return resolveLevel(location.search, stored);
}

export function setLevel(l: Level): void {
  try { localStorage.setItem(KEY, l); } catch { /* storage blocked */ }
}
