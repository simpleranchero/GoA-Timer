import { describe, it, expect } from 'vitest';
import {
  parseShareFromSearch,
  buildShareUrl,
  encodeShare,
  DraftSharePayload
} from '../../services/DraftShareService';
import { heroes } from '../../data/heroes';
import { generateRoster, RosterPlayer } from '../../services/RosterGenerator';

const search = (url: string) => new URL(url).search;

const roundTrip = (payload: DraftSharePayload) => parseShareFromSearch(search(buildShareUrl(payload)));

const basePlayers: RosterPlayer[] = [
  { name: 'Alice', color: 'blue', mode: 'UNO' },
  { name: 'Bob', color: 'gray', mode: 'DUO' },
  { name: 'Carol', color: 'red', mode: 'ANY' },
  { name: 'Dan', color: 'gray', mode: 'UNO' }
];

const basePayload: DraftSharePayload = {
  players: basePlayers,
  roster: { blue: ['Alice', 'Bob', 'Bob'], red: ['Carol', 'Carol', 'Dan'] },
  coin: 'red',
  heroes: heroes.slice(3, 18)
};

describe('Draft share link v2', () => {
  it('round-trips a full payload', () => {
    const r = roundTrip(basePayload);
    expect(r?.error).toBeNull();
    expect(r?.payload).toEqual(basePayload);
  });

  it('declares each name once and references players by index', () => {
    const value = encodeShare(basePayload);
    expect(value).toBe(`2~buAlice.gdBob.raCarol.guDan~011~223~r~${heroes.slice(3, 18).map(h => h.id.toString(36)).join('')}`);
    expect(value.match(/Bob/g)).toHaveLength(1);
  });

  it('round-trips with no coin and no heroes', () => {
    const payload = { ...basePayload, coin: null, heroes: null };
    expect(roundTrip(payload)?.payload).toEqual(payload);
  });

  it('round-trips names with separators, spaces, unicode and URL characters', () => {
    const names = ['A.B', 'C~D', 'Zoë Ünïcode', 'x&y=z?#', '100% "quoted"', 'Émile+Plus'];
    const players: RosterPlayer[] = names.map(name => ({ name, color: 'gray', mode: 'UNO' }));
    const payload: DraftSharePayload = {
      players,
      roster: { blue: names.slice(0, 3), red: names.slice(3) },
      coin: 'blue',
      heroes: null
    };
    const r = roundTrip(payload);
    expect(r?.error).toBeNull();
    expect(r?.payload).toEqual(payload);
  });

  it('round-trips generated 10-hero rosters with a 22-hero pool', () => {
    const players: RosterPlayer[] = [
      { name: 'U1', color: 'gray', mode: 'UNO' },
      { name: 'U2', color: 'gray', mode: 'UNO' },
      ...['A1', 'A2', 'A3', 'A4'].map(name => ({ name, color: 'gray' as const, mode: 'ANY' as const }))
    ];
    for (let i = 0; i < 20; i++) {
      const payload: DraftSharePayload = {
        players,
        roster: generateRoster(players, 10)!,
        coin: 'blue',
        heroes: heroes.slice(0, 22)
      };
      expect(roundTrip(payload)?.payload).toEqual(payload);
    }
  });

  it('handles hero ids of 36 and above', () => {
    const big = [
      { ...heroes[0], id: 40 },
      { ...heroes[1], id: 7 }
    ];
    const value = encodeShare({ ...basePayload, heroes: big });
    expect(value.endsWith('~14.7.')).toBe(true);
  });

  it('is much shorter than the legacy v1 link', () => {
    const v1 = `?draftShare=${encodeURIComponent(
      JSON.stringify({
        v: 1,
        players: basePlayers.map(p => ({ n: p.name, c: p.color, m: p.mode })),
        roster: basePayload.roster,
        coin: basePayload.coin,
        heroes: basePayload.heroes!.map(h => h.id)
      })
    )}`;
    const v2 = search(buildShareUrl(basePayload));
    expect(v2.length * 3).toBeLessThan(v1.length);
  });
});

describe('Draft share link — legacy v1 still loads', () => {
  it('parses a v1 JSON link (URLSearchParams-encoded)', () => {
    const params = new URLSearchParams();
    params.set(
      'draftShare',
      JSON.stringify({
        v: 1,
        players: basePlayers.map(p => ({ n: p.name, c: p.color, m: p.mode })),
        roster: basePayload.roster,
        coin: 'red',
        heroes: basePayload.heroes!.map(h => h.id)
      })
    );
    const r = parseShareFromSearch(`?${params.toString()}`);
    expect(r?.error).toBeNull();
    expect(r?.payload).toEqual(basePayload);
  });
});

describe('Draft share link — bad input', () => {
  const bad = [
    '2~',
    '3~guA.guB~0~1~~',
    '2~~0~1~~',
    '2~xuA.guB~0~1~~', // bad color
    '2~gxA.guB~0~1~~', // bad mode
    '2~guA.guB~0~9~~', // index out of range
    '2~guA.guB~0~~~', // uneven teams
    '2~guA.guB~0~1~x~', // bad coin
    '2~guA.guB~0~1~~Z', // bad hero char
    '2~guA.guB~0~1~~zz', // unknown hero id
    '%7Bnot json'
  ];
  for (const value of bad) {
    it(`rejects ${value}`, () => {
      expect(parseShareFromSearch(`?draftShare=${value}`)?.error).toBeTruthy();
    });
  }

  it('returns null when there is no share param', () => {
    expect(parseShareFromSearch('?foo=bar')).toBeNull();
    expect(parseShareFromSearch('')).toBeNull();
  });
});
