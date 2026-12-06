import { describe, it, expect } from 'vitest';
import {
  generateRoster,
  GeneratedRoster,
  IndicatorColor,
  IndicatorMode,
  RosterPlayer
} from '../../services/RosterGenerator';
import { sampleRandomHeroes, heroPoolSize } from '../../services/HeroPool';
import { heroes } from '../../data/heroes';

const COLORS: IndicatorColor[] = ['gray', 'blue', 'red'];
const MODES: IndicatorMode[] = ['UNO', 'DUO', 'ANY'];

const p = (name: string, mode: IndicatorMode = 'UNO', color: IndicatorColor = 'gray'): RosterPlayer => ({
  name,
  color,
  mode
});

function permutations<T>(a: T[]): T[][] {
  if (a.length <= 1) return [a];
  return a.flatMap((x, i) => permutations([...a.slice(0, i), ...a.slice(i + 1)]).map(rest => [x, ...rest]));
}

// Independent brute-force reference: is there ANY valid roster for these players?
// Tries every team bitmask x every DUO bitmask and checks the rules directly.
function referenceFeasible(players: RosterPlayer[], target: number): boolean {
  const n = players.length;
  if (n === 0) return false;
  const half = target / 2;
  for (let teamMask = 0; teamMask < 1 << n; teamMask++) {
    for (let duoMask = 0; duoMask < 1 << n; duoMask++) {
      let ok = true;
      const heroCount = { blue: 0, red: 0 };
      for (let i = 0; i < n && ok; i++) {
        const team = teamMask & (1 << i) ? 'blue' : 'red';
        const duo = !!(duoMask & (1 << i));
        const pl = players[i];
        if (pl.color !== 'gray' && pl.color !== team) ok = false;
        if (pl.mode === 'UNO' && duo) ok = false;
        if (pl.mode === 'DUO' && !duo) ok = false;
        heroCount[team] += duo ? 2 : 1;
      }
      if (ok && heroCount.blue === half && heroCount.red === half) {
        return true;
      }
    }
  }
  return false;
}

// Asserts that a generated roster obeys every rule for the given players.
function expectValidRoster(players: RosterPlayer[], target: number, r: GeneratedRoster) {
  const half = target / 2;
  expect(r.blue).toHaveLength(half);
  expect(r.red).toHaveLength(half);
  for (const pl of players) {
    const inBlue = r.blue.filter(x => x === pl.name).length;
    const inRed = r.red.filter(x => x === pl.name).length;
    // Each player on exactly one team
    expect(inBlue === 0 || inRed === 0).toBe(true);
    const slots = inBlue + inRed;
    if (pl.mode === 'UNO') expect(slots).toBe(1);
    if (pl.mode === 'DUO') expect(slots).toBe(2);
    if (pl.mode === 'ANY') expect([1, 2]).toContain(slots);
    if (pl.color === 'blue') expect(inBlue).toBe(slots);
    if (pl.color === 'red') expect(inRed).toBe(slots);
  }
  // Nobody outside the player list
  const names = new Set(players.map(x => x.name));
  for (const x of [...r.blue, ...r.red]) expect(names.has(x)).toBe(true);
}

describe('generateRoster — reported cases', () => {
  it('2x UNO + 1 DUO + 1 ANY (all gray) makes a 6-hero roster in every player order', () => {
    const base = [p('U1'), p('U2'), p('D', 'DUO'), p('A', 'ANY')];
    for (const order of permutations(base)) {
      for (let i = 0; i < 20; i++) {
        const r = generateRoster(order, 6);
        expect(r, order.map(x => x.name).join(',')).not.toBeNull();
        expectValidRoster(order, 6, r!);
        // The ANY player must pilot 2 heroes, on the team opposite the DUO
        expect([...r!.blue, ...r!.red].filter(x => x === 'A')).toHaveLength(2);
      }
    }
  });

  it('2x UNO + 1 DUO + 1 ANY fails when both UNOs are forced onto the same team', () => {
    const players = [p('U1', 'UNO', 'blue'), p('U2', 'UNO', 'blue'), p('D', 'DUO'), p('A', 'ANY')];
    expect(generateRoster(players, 6)).toBeNull();
  });

  it('4 UNO players make a 4-hero roster, not a 6-hero one', () => {
    const players = ['A', 'B', 'C', 'D'].map(n => p(n));
    expect(generateRoster(players, 4)).not.toBeNull();
    expect(generateRoster(players, 6)).toBeNull();
  });

  it('6 UNO players make a 6-hero roster', () => {
    const players = ['A', 'B', 'C', 'D', 'E', 'F'].map(n => p(n));
    expectValidRoster(players, 6, generateRoster(players, 6)!);
  });

  it('3 ANY players can make 4 heroes (one pilots 2) and 6 heroes (two pilot 2)', () => {
    const players = [p('A', 'ANY'), p('B', 'ANY'), p('C', 'ANY')];
    expectValidRoster(players, 4, generateRoster(players, 4)!);
    // 6 heroes from 3 players needs 3 doubles → one team gets 4 heroes → infeasible
    expect(generateRoster(players, 6)).toBeNull();
  });

  it('two fixed DUOs on the same team is infeasible in a 6-hero game (4 > 3 heroes)', () => {
    const players = [p('A', 'DUO', 'blue'), p('B', 'DUO', 'blue'), p('C'), p('D')];
    expect(generateRoster(players, 6)).toBeNull();
  });

  it('empty player list returns null', () => {
    expect(generateRoster([], 4)).toBeNull();
    expect(generateRoster([], 6)).toBeNull();
  });
});

describe('generateRoster — exhaustive check against brute force', () => {
  // Every combination of color x mode for 1–4 players, both targets.
  it('matches the reference for every 1–4 player setup', () => {
    let checked = 0;
    for (let n = 1; n <= 4; n++) {
      const combos = Math.pow(9, n);
      for (let c = 0; c < combos; c++) {
        let k = c;
        const players: RosterPlayer[] = [];
        for (let i = 0; i < n; i++) {
          players.push(p(`P${i}`, MODES[k % 3], COLORS[Math.floor(k / 3) % 3]));
          k = Math.floor(k / 9);
        }
        for (const target of [4, 6]) {
          const r = generateRoster(players, target);
          const feasible = referenceFeasible(players, target);
          const label = `${target}: ${players.map(x => `${x.color}/${x.mode}`).join(' ')}`;
          expect(r !== null, label).toBe(feasible);
          if (r) expectValidRoster(players, target, r);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(10000);
  });

  // Random 5–6 player setups (too many to enumerate fully).
  it('matches the reference for 2000 random 5–6 player setups', () => {
    let seed = 12345;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 2000; t++) {
      const n = 5 + Math.floor(rand() * 2);
      const players = Array.from({ length: n }, (_, i) =>
        p(`P${i}`, MODES[Math.floor(rand() * 3)], COLORS[Math.floor(rand() * 3)])
      );
      const r = generateRoster(players, 6);
      expect(r !== null).toBe(referenceFeasible(players, 6));
      if (r) expectValidRoster(players, 6, r);
    }
  });
});

describe('generateRoster — 8 and 10 hero games', () => {
  it('8 UNO players make an 8-hero roster', () => {
    const players = 'ABCDEFGH'.split('').map(n => p(n));
    for (let i = 0; i < 20; i++) expectValidRoster(players, 8, generateRoster(players, 8)!);
  });

  it('10 UNO players make a 10-hero roster', () => {
    const players = 'ABCDEFGHIJ'.split('').map(n => p(n));
    for (let i = 0; i < 20; i++) expectValidRoster(players, 10, generateRoster(players, 10)!);
  });

  it('6 players with 2 DUOs make an 8-hero roster; DUOs may share a team', () => {
    const players = [p('D1', 'DUO'), p('D2', 'DUO'), p('A'), p('B'), p('C'), p('E')];
    let sameTeam = false;
    let split = false;
    for (let i = 0; i < 100; i++) {
      const r = generateRoster(players, 8)!;
      expectValidRoster(players, 8, r);
      if (r.blue.includes('D1') === r.blue.includes('D2')) sameTeam = true;
      else split = true;
    }
    expect(sameTeam).toBe(true);
    expect(split).toBe(true);
  });

  it('reported case: 2 UNO + 4 ANY make a 10-hero roster in every order', () => {
    const base = [p('U1'), p('U2'), p('A1', 'ANY'), p('A2', 'ANY'), p('A3', 'ANY'), p('A4', 'ANY')];
    // 6 players for 10 heroes → exactly 4 players pilot 2, so every ANY doubles
    for (const order of permutations(base)) {
      const r = generateRoster(order, 10);
      expect(r, order.map(x => x.name).join(',')).not.toBeNull();
      expectValidRoster(order, 10, r!);
      for (const a of ['A1', 'A2', 'A3', 'A4']) {
        expect([...r!.blue, ...r!.red].filter(x => x === a)).toHaveLength(2);
      }
      // Each team: 3 players, 5 heroes
      expect(new Set(r!.blue).size).toBe(3);
      expect(new Set(r!.red).size).toBe(3);
    }
  });

  it('two DUOs on one team in a 10-hero game', () => {
    const players = [p('D1', 'DUO', 'blue'), p('D2', 'DUO', 'blue'), p('B'), ...'CDEFG'.split('').map(n => p(n, 'UNO', 'red'))];
    const r = generateRoster(players, 10)!;
    expectValidRoster(players, 10, r);
    expect([...r.blue].sort()).toEqual(['B', 'D1', 'D1', 'D2', 'D2']);
  });

  it('9 players with 1 ANY make a 10-hero roster (ANY pilots 2)', () => {
    const players = [p('A', 'ANY'), ...'BCDEFGHI'.split('').map(n => p(n))];
    const r = generateRoster(players, 10)!;
    expectValidRoster(players, 10, r);
    expect([...r.blue, ...r.red].filter(x => x === 'A')).toHaveLength(2);
  });

  it('wrong player count for 8/10 returns null', () => {
    expect(generateRoster('ABCDEF'.split('').map(n => p(n)), 8)).toBeNull();
    expect(generateRoster('ABCDEFGHIJK'.split('').map(n => p(n)), 10)).toBeNull();
  });

  it('respects fixed colors in a 10-hero game', () => {
    const players = [
      ...'ABCDE'.split('').map(n => p(n, 'UNO', 'blue')),
      ...'FGHIJ'.split('').map(n => p(n, 'UNO', 'red'))
    ];
    const r = generateRoster(players, 10)!;
    expect([...r.blue].sort()).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  // The brute-force reference is 4^n per setup, so keep this sample modest.
  it('matches the reference for 150 random 7–10 player setups', { timeout: 60000 }, () => {
    let seed = 777;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const n = 7 + Math.floor(rand() * 4);
      const players = Array.from({ length: n }, (_, i) =>
        p(`P${i}`, MODES[Math.floor(rand() * 3)], COLORS[Math.floor(rand() * 3)])
      );
      for (const target of [8, 10]) {
        const r = generateRoster(players, target);
        expect(r !== null).toBe(referenceFeasible(players, target));
        if (r) expectValidRoster(players, target, r);
      }
    }
  });

  it('is fast for the worst case (10 gray ANY players)', () => {
    const players = 'ABCDEFGHIJ'.split('').map(n => p(n, 'ANY'));
    const start = performance.now();
    for (const target of [4, 6, 8, 10]) generateRoster(players, target);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('generateRoster — randomness', () => {
  it('produces different rosters across calls', () => {
    const players = ['A', 'B', 'C', 'D', 'E', 'F'].map(n => p(n));
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) seen.add([...generateRoster(players, 6)!.blue].sort().join(','));
    // C(6,3) = 20 possible blue teams; 100 draws should hit most of them
    expect(seen.size).toBeGreaterThanOrEqual(15);
  });

  it('varies which ANY player pilots 2 heroes', () => {
    const players = [p('A', 'ANY'), p('B', 'ANY'), p('C'), p('D')];
    const doubled = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const r = generateRoster(players, 6)!;
      for (const name of ['A', 'B']) {
        if ([...r.blue, ...r.red].filter(x => x === name).length === 2) doubled.add(name);
      }
    }
    expect(doubled).toEqual(new Set(['A', 'B']));
  });

  it('is deterministic for a given rng', () => {
    const players = ['A', 'B', 'C', 'D'].map(n => p(n));
    const rng = () => 0.42;
    expect(generateRoster(players, 4, rng)).toEqual(generateRoster(players, 4, rng));
  });
});

describe('sampleRandomHeroes', () => {
  it('returns 15 distinct heroes', () => {
    const pool = sampleRandomHeroes(heroes, 15);
    expect(pool).toHaveLength(15);
    expect(new Set(pool.map(h => h.id)).size).toBe(15);
  });

  it('pool size is 15 for 4/6-hero games, 18 for 8, 22 for 10', () => {
    expect([4, 6, 8, 10].map(heroPoolSize)).toEqual([15, 15, 18, 22]);
    for (const n of [4, 6, 8, 10]) {
      const pool = sampleRandomHeroes(heroes, heroPoolSize(n));
      expect(new Set(pool.map(h => h.id)).size).toBe(heroPoolSize(n));
    }
  });

  it('produces different pools across calls', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) seen.add(sampleRandomHeroes(heroes, 15).map(h => h.id).sort().join(','));
    expect(seen.size).toBeGreaterThan(15);
  });
});
