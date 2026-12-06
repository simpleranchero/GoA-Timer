// src/services/DraftShareService.ts
// Encodes/decodes the Draft card's shareable state (Current Players, generated
// roster, coin result, revealed hero pool) into a `draftShare` URL query parameter.
// See thoughts/requirements/refined/7-share.md (REQ-7).
//
// v2 format (compact, current):  draftShare=2~<players>~<blue>~<red>~<coin>~<heroes>
//   players: entries joined by '.', each = color char (g/b/r) + mode char (u/d/a)
//            + percent-encoded name (with '.' and '~' escaped too). Names are
//            declared once here and referenced by index everywhere else.
//   blue/red: one base-36 char per hero slot = index into players (DUO repeats).
//   coin:    'b', 'r', or empty.
//   heroes:  one base-36 char per hero id; if any id >= 36, each id is followed by '.'.
// v1 format (legacy JSON, still accepted when parsing): {"v":1,"players":[...],...}

import { Hero } from '../types';
import { heroes } from '../data/heroes';
import { IndicatorColor, IndicatorMode, RosterPlayer, GeneratedRoster } from './RosterGenerator';
import type { CoinSide } from '../components/CoinToss';

// Distinct from the unrelated `share` param used by the Supabase-backed
// Cloud Sync "view someone's stats" feature (ViewModeContext.tsx /
// services/supabase/ShareService.ts) — reusing `share` collides with that
// flow's app-wide URL check and its own error UI.
const SHARE_PARAM = 'draftShare';
const SHARE_VERSION = 2;
const SHARE_ERROR_MESSAGE = 'This share link could not be loaded.';

export interface DraftSharePayload {
  players: RosterPlayer[];
  roster: GeneratedRoster;
  coin: CoinSide | null;
  heroes: Hero[] | null;
}

export type ParsedShare =
  | { payload: DraftSharePayload; error: null }
  | { payload: null; error: string };

const COLORS: IndicatorColor[] = ['gray', 'blue', 'red'];
const MODES: IndicatorMode[] = ['UNO', 'DUO', 'ANY'];
const COLOR_CODE: Record<IndicatorColor, string> = { gray: 'g', blue: 'b', red: 'r' };
const MODE_CODE: Record<IndicatorMode, string> = { UNO: 'u', DUO: 'd', ANY: 'a' };
const MAX_INDEX = 36; // single base-36 char per roster slot

const fail = (): ParsedShare => ({ payload: null, error: SHARE_ERROR_MESSAGE });

// encodeURIComponent leaves '.' and '~' alone; they are our separators.
const encodeName = (name: string) =>
  encodeURIComponent(name).replace(/\./g, '%2E').replace(/~/g, '%7E');

function isValidPlayer(p: any): p is { n: string; c: IndicatorColor; m: IndicatorMode } {
  return !!p && typeof p.n === 'string' && p.n.trim() !== '' &&
    COLORS.includes(p.c) && MODES.includes(p.m);
}

function resolveHeroes(ids: unknown[]): Hero[] | null {
  const resolved = ids.map(id => heroes.find(h => h.id === id) ?? null);
  return resolved.some(h => !h) ? null : (resolved as Hero[]);
}

function rosterIsValid(blue: unknown, red: unknown): blue is string[] {
  return Array.isArray(blue) && Array.isArray(red) && blue.length > 0 && blue.length === red.length;
}

// Reads the raw (still percent-encoded) param value, so separators inside
// names stay escaped until each name is decoded on its own.
function rawParam(search: string): string | null {
  const match = search.match(new RegExp(`[?&]${SHARE_PARAM}=([^&]*)`));
  return match ? match[1] : null;
}

function parseV1(raw: string): ParsedShare {
  const data = JSON.parse(decodeURIComponent(raw.replace(/\+/g, ' ')));
  if (data?.v !== 1) return fail();
  if (!Array.isArray(data.players) || data.players.length === 0 || !data.players.every(isValidPlayer)) {
    return fail();
  }
  if (!data.roster || !rosterIsValid(data.roster.blue, data.roster.red)) return fail();
  if (data.coin !== null && data.coin !== 'blue' && data.coin !== 'red') return fail();

  let resolvedHeroes: Hero[] | null = null;
  if (data.heroes !== null && data.heroes !== undefined) {
    if (!Array.isArray(data.heroes)) return fail();
    resolvedHeroes = resolveHeroes(data.heroes);
    if (!resolvedHeroes) return fail();
  }

  return {
    error: null,
    payload: {
      players: data.players.map((p: { n: string; c: IndicatorColor; m: IndicatorMode }) => ({
        name: p.n,
        color: p.c,
        mode: p.m
      })),
      roster: { blue: data.roster.blue, red: data.roster.red },
      coin: data.coin,
      heroes: resolvedHeroes
    }
  };
}

function parseV2(raw: string): ParsedShare {
  const parts = raw.split('~');
  if (parts.length !== 6 || parts[0] !== String(SHARE_VERSION)) return fail();
  const [, playersPart, bluePart, redPart, coinPart, heroesPart] = parts;

  if (!playersPart) return fail();
  const players: RosterPlayer[] = [];
  for (const entry of playersPart.split('.')) {
    const color = COLORS.find(c => COLOR_CODE[c] === entry[0]);
    const mode = MODES.find(m => MODE_CODE[m] === entry[1]);
    const name = decodeURIComponent(entry.slice(2));
    if (!color || !mode || name.trim() === '') return fail();
    players.push({ name, color, mode });
  }

  const toNames = (s: string): string[] | null => {
    const names: string[] = [];
    for (const ch of s) {
      const i = parseInt(ch, 36);
      if (Number.isNaN(i) || i >= players.length) return null;
      names.push(players[i].name);
    }
    return names;
  };
  const blue = toNames(bluePart);
  const red = toNames(redPart);
  if (!blue || !red || !rosterIsValid(blue, red)) return fail();

  let coin: CoinSide | null;
  if (coinPart === 'b') coin = 'blue';
  else if (coinPart === 'r') coin = 'red';
  else if (coinPart === '') coin = null;
  else return fail();

  let resolvedHeroes: Hero[] | null = null;
  if (heroesPart !== '') {
    const tokens = heroesPart.includes('.')
      ? heroesPart.split('.').filter(t => t !== '')
      : heroesPart.split('');
    const ids = tokens.map(t => (/^[0-9a-z]+$/.test(t) ? parseInt(t, 36) : NaN));
    if (ids.some(Number.isNaN)) return fail();
    resolvedHeroes = resolveHeroes(ids);
    if (!resolvedHeroes) return fail();
  }

  return { error: null, payload: { players, roster: { blue, red }, coin, heroes: resolvedHeroes } };
}

// R6/R10: reads window.location.search. Returns null when there's no share
// param at all (nothing to hydrate); returns {error} when one is present but
// unusable (Decision 9); returns {payload} when it decodes cleanly.
export function parseShareFromSearch(search: string): ParsedShare | null {
  const raw = rawParam(search);
  if (!raw) return null;
  try {
    // v1 links are URL-encoded JSON, so they start with an encoded '{'.
    return raw.startsWith('%7B') || raw.startsWith('{') ? parseV1(raw) : parseV2(raw);
  } catch {
    return fail();
  }
}

// Encodes just the param value (exported for tests).
export function encodeShare(payload: DraftSharePayload): string {
  const players = payload.players.slice(0, MAX_INDEX);
  const index = new Map(players.map((p, i) => [p.name, i.toString(36)]));
  const rosterCode = (names: string[]) => names.map(n => index.get(n) ?? '').join('');

  const playersPart = players
    .map(p => COLOR_CODE[p.color] + MODE_CODE[p.mode] + encodeName(p.name))
    .join('.');
  const coinPart = payload.coin === 'blue' ? 'b' : payload.coin === 'red' ? 'r' : '';
  const ids = payload.heroes ? payload.heroes.map(h => h.id) : [];
  const heroesPart = ids.every(id => id < 36)
    ? ids.map(id => id.toString(36)).join('')
    : ids.map(id => id.toString(36) + '.').join(''); // trailing '.' marks the multi-char form

  return [
    SHARE_VERSION,
    playersPart,
    rosterCode(payload.roster.blue),
    rosterCode(payload.roster.red),
    coinPart,
    heroesPart
  ].join('~');
}

// R3/R5: encodes the given live state into a full, absolute URL.
export function buildShareUrl(payload: DraftSharePayload): string {
  return `${window.location.origin}${window.location.pathname}?${SHARE_PARAM}=${encodeShare(payload)}`;
}
