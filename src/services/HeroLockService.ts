// src/services/HeroLockService.ts
// Per-hero draft locks, persisted in localStorage.
//   'in'  = the hero is always part of the generated pool
//   'out' = the hero never appears in the generated pool
// Heroes without an entry are drawn at random as usual.

export type HeroLock = 'in' | 'out';
export type HeroLocks = Record<number, HeroLock>;

const STORAGE_KEY = 'goa_hero_locks_v1';

export function loadHeroLocks(): HeroLocks {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(([id, lock]) => /^\d+$/.test(id) && (lock === 'in' || lock === 'out'))
    ) as HeroLocks;
  } catch (e) {
    console.warn('Failed to load hero locks', e);
    return {};
  }
}

export function saveHeroLocks(locks: HeroLocks): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(locks));
  } catch (e) {
    console.warn('Failed to save hero locks', e);
  }
}

// Applies `lock` to the hero, or clears it when that lock is already set.
export function toggleHeroLock(locks: HeroLocks, heroId: number, lock: HeroLock): HeroLocks {
  const next = { ...locks };
  if (next[heroId] === lock) delete next[heroId];
  else next[heroId] = lock;
  return next;
}

export function countHeroLocks(locks: HeroLocks): { lockedIn: number; lockedOut: number } {
  const values = Object.values(locks);
  return {
    lockedIn: values.filter(l => l === 'in').length,
    lockedOut: values.filter(l => l === 'out').length
  };
}
