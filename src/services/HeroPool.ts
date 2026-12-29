// src/services/HeroPool.ts
// Pure sampling helper for the Draft card's hero-pool reveal.
// See thoughts/requirements/refined/5-draft.md (REQ-5 R3, Decision 6).

import { Hero } from '../types';
import type { HeroLocks } from './HeroLockService';

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Locks always win over `count`: every locked-in hero is included even if that
// makes the pool larger, and locked-out heroes are never used to fill it up.
export function sampleRandomHeroes(pool: Hero[], count: number, locks: HeroLocks = {}): Hero[] {
  const lockedIn = pool.filter(h => locks[h.id] === 'in');
  const unlocked = pool.filter(h => !locks[h.id]);
  const fill = shuffle(unlocked).slice(0, Math.max(0, count - lockedIn.length));
  // Shuffle again so locked-in heroes aren't always listed first.
  return shuffle([...lockedIn, ...fill]);
}

// Draft pool size for a roster of `rosterHeroes` heroes: 15 for 4/6-hero games,
// twice the hero count plus 2 for larger ones (18 for 8, 22 for 10).
export function heroPoolSize(rosterHeroes: number): number {
  return Math.max(15, rosterHeroes * 2 + 2);
}
