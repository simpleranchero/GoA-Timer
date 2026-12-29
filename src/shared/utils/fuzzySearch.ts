// src/shared/utils/fuzzySearch.ts
// Small fuzzy name matcher, meant for short lists such as the hero roster.

const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

function isSubsequence(query: string, text: string): boolean {
  let i = 0;
  for (const ch of text) if (ch === query[i]) i++;
  return i === query.length;
}

// Smallest edit distance (swapped neighbours count as one edit) between `query`
// and any prefix of `text`, so typos are forgiven while still typing.
function prefixDistance(query: string, text: string): number {
  const d = Array.from({ length: query.length + 1 }, (_, i) => [i]);
  for (let j = 0; j <= text.length; j++) d[0][j] = j;
  for (let i = 1; i <= query.length; i++) {
    for (let j = 1; j <= text.length; j++) {
      const cost = query[i - 1] === text[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && query[i - 1] === text[j - 2] && query[i - 2] === text[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return Math.min(...d[query.length]);
}

// Lower is better; null means no match.
export function fuzzyScore(query: string, text: string): number | null {
  const q = normalize(query);
  if (!q) return 0;
  const full = normalize(text);
  const words = text.split(/\s+/).map(normalize);

  if (full.startsWith(q)) return 0;
  if (words.some(w => w.startsWith(q))) return 1;
  if (full.includes(q)) return 2;
  const allowedTypos = q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0;
  if (allowedTypos > 0 && [full, ...words].some(w => prefixDistance(q, w) <= allowedTypos)) return 3;
  if (isSubsequence(q, full)) return 4;
  return null;
}

// Best matches first; items with equal scores keep their incoming order.
export function fuzzyFilter<T>(items: T[], query: string, getText: (item: T) => string): T[] {
  return items
    .map(item => ({ item, score: fuzzyScore(query, getText(item)) }))
    .filter((e): e is { item: T; score: number } => e.score !== null)
    .sort((a, b) => a.score - b.score)
    .map(e => e.item);
}
