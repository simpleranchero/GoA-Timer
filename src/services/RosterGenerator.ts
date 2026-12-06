// src/services/RosterGenerator.ts
// Balancing algorithm for the Draft card's roster-generation buttons.
// See thoughts/requirements/refined/4-roster.md (REQ-4 R3-R9) for the rules this implements.
//
// Every valid roster (gray players on either team, ANY players as one or two
// heroes) is enumerated, and one is picked uniformly at random (reservoir
// sampling, so nothing is stored), so repeated clicks with the same Current
// Players produce different rosters. Works for any even target (4/6/8/10).

export type IndicatorColor = 'gray' | 'blue' | 'red';
export type IndicatorMode = 'UNO' | 'DUO' | 'ANY';
export type TeamColor = 'blue' | 'red';

export interface RosterPlayer {
  name: string;
  color: IndicatorColor;
  mode: IndicatorMode;
}

export interface GeneratedRoster {
  blue: string[];
  red: string[];
}

interface Assignment {
  name: string;
  team: TeamColor;
  duo: boolean;
}

function shuffle<T>(array: T[], rng: () => number): T[] {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Returns null when no assignment satisfies R4 (equal heroes per team, R3 target),
// and R6 (color preference). Any number of players per team may pilot two
// heroes (in 4/6-hero games the hero count already limits it to one).
export function generateRoster(
  players: RosterPlayer[],
  targetHeroes: number,
  rng: () => number = Math.random
): GeneratedRoster | null {
  if (players.length === 0) return null;
  const heroesPerTeam = targetHeroes / 2;

  let chosen: Assignment[] | null = null;
  let validCount = 0;
  const current: Assignment[] = [];

  const search = (i: number, blueHeroes: number, redHeroes: number) => {
    if (blueHeroes > heroesPerTeam || redHeroes > heroesPerTeam) return;
    if (i === players.length) {
      if (blueHeroes === heroesPerTeam && redHeroes === heroesPerTeam) {
        validCount++;
        if (rng() * validCount < 1) chosen = [...current];
      }
      return;
    }
    const p = players[i];
    const teams: TeamColor[] = p.color === 'gray' ? ['blue', 'red'] : [p.color]; // R6
    const duoOptions: boolean[] = p.mode === 'ANY' ? [false, true] : [p.mode === 'DUO']; // R7
    for (const team of teams) {
      for (const duo of duoOptions) {
        const h = duo ? 2 : 1;
        current.push({ name: p.name, team, duo });
        if (team === 'blue') search(i + 1, blueHeroes + h, redHeroes);
        else search(i + 1, blueHeroes, redHeroes + h);
        current.pop();
      }
    }
  };
  search(0, 0, 0);

  // TS can't see the assignment inside `search`, so re-widen the type here.
  const picked = chosen as Assignment[] | null;
  if (!picked) return null;

  const blue: string[] = [];
  const red: string[] = [];
  for (const a of shuffle(picked, rng)) {
    const list = a.team === 'blue' ? blue : red;
    list.push(a.name);
    if (a.duo) list.push(a.name); // R10: DUO listed twice
  }
  return { blue, red };
}
