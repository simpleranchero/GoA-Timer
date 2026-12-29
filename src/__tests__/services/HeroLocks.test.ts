import { describe, it, expect } from 'vitest';
import { heroes } from '../../data/heroes';
import { sampleRandomHeroes } from '../../services/HeroPool';
import { HeroLocks, toggleHeroLock } from '../../services/HeroLockService';
import { fuzzyFilter } from '../../shared/utils/fuzzySearch';

const lock = (ids: number[], value: 'in' | 'out'): HeroLocks =>
  Object.fromEntries(ids.map(id => [id, value]));

describe('sampleRandomHeroes with locks', () => {
  it('always includes locked-in and never includes locked-out heroes', () => {
    const locks = { ...lock([0, 5, 31], 'in'), ...lock([1, 2, 30], 'out') };
    for (let i = 0; i < 300; i++) {
      const ids = sampleRandomHeroes(heroes, 15, locks).map(h => h.id);
      expect(ids).toHaveLength(15);
      expect(new Set(ids).size).toBe(15);
      expect(ids).toEqual(expect.arrayContaining([0, 5, 31]));
      for (const out of [1, 2, 30]) expect(ids).not.toContain(out);
    }
  });

  it('grows the pool when more heroes are locked in than fit', () => {
    const ids = heroes.slice(0, 18).map(h => h.id);
    const pool = sampleRandomHeroes(heroes, 15, lock(ids, 'in'));
    expect(pool.map(h => h.id).sort((a, b) => a - b)).toEqual(ids);
  });

  it('shrinks the pool when too many heroes are locked out', () => {
    const out = heroes.slice(10).map(h => h.id);
    expect(sampleRandomHeroes(heroes, 15, lock(out, 'out'))).toHaveLength(10);
  });
});

describe('toggleHeroLock', () => {
  it('sets, switches and clears a lock', () => {
    const a = toggleHeroLock({}, 3, 'in');
    expect(a).toEqual({ 3: 'in' });
    const b = toggleHeroLock(a, 3, 'out');
    expect(b).toEqual({ 3: 'out' });
    expect(toggleHeroLock(b, 3, 'out')).toEqual({});
  });
});

describe('fuzzyFilter on hero names', () => {
  const sorted = [...heroes].sort((a, b) => a.name.localeCompare(b.name));
  const search = (q: string) => fuzzyFilter(sorted, q, h => h.name).map(h => h.name);

  it('keeps the full alphabetical list for an empty query', () => {
    expect(search(' ')).toEqual(sorted.map(h => h.name));
  });

  it.each([
    ['min', 'Min'],
    ['pyro', 'Widget and Pyro'],
    ['slvr', 'Silverarrow'],
    ['wsap', 'Wasp'],
    ['mortimor', 'Mortimer'],
    ['TIGER', 'Tigerclaw']
  ])('ranks the expected hero first for "%s"', (query, expected) => {
    expect(search(query)[0]).toBe(expected);
  });

  it('returns nothing for unrelated text', () => {
    expect(search('zzzz')).toEqual([]);
  });
});
