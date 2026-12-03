// Command palette search (pure): fuzzy scoring, the `@project` scope and the
// ranking of results. Kept out of CommandPalette.tsx so it is unit-tested
// without a DOM.
//
// Winch slice 02 (docs/winch/slices/02-project-aware-palette.md): a session
// row matches on its name first and on its context (project, branch, agents)
// second; `@name` narrows the list to one project; at an equal score a
// session that needs the user comes first.

/**
 * Scores `str` against `query`; null when not every query character appears
 * in order. Higher is better: consecutive matches and word starts earn more.
 */
export function fuzzyScore(str: string, query: string): number | null {
  if (query.length === 0) return 0;
  const s = str.toLowerCase();
  const q = query.toLowerCase();
  let si = 0;
  let qi = 0;
  let score = 0;
  let consecutive = 0;
  let lastMatchIdx = -1;

  while (si < s.length && qi < q.length) {
    if (s[si] === q[qi]) {
      // Reward consecutive matches and start-of-word matches.
      consecutive++;
      if (lastMatchIdx === si - 1) {
        score += 2 + consecutive;
      } else {
        consecutive = 0;
        score += 1;
      }
      if (si === 0 || s[si - 1] === ' ' || s[si - 1] === '-' || s[si - 1] === '_' || s[si - 1] === '/' || s[si - 1] === '·') {
        score += 3;
      }
      lastMatchIdx = si;
      qi++;
    }
    si++;
  }

  return qi === q.length ? score : null;
}

/**
 * What a row offers the search, beyond its label. `keywords` match at a
 * lower weight than the label (a session named "api" beats one that is
 * merely on a branch called "api-fix"); `projectId` lets `@` scope it;
 * `attentionRank` breaks ties (lower = more urgent).
 */
export interface SearchableItem {
  label: string;
  keywords?: readonly string[];
  projectId?: string;
  attentionRank?: number;
}

/** A keyword match is worth this share of the same match on the label. */
export const KEYWORD_WEIGHT = 0.5;

/** The item's score for `text`, or null when neither label nor keywords match. */
export function scoreItem(item: SearchableItem, text: string): number | null {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  // Every word must match the label or a keyword; the score is the sum, so
  // "client infra" finds infra in client-a even though no single field
  // holds both words.
  let total = 0;
  for (const word of words) {
    const onLabel = fuzzyScore(item.label, word);
    let onKeyword: number | null = null;
    for (const kw of item.keywords ?? []) {
      const sc = fuzzyScore(kw, word);
      if (sc !== null && (onKeyword === null || sc > onKeyword)) onKeyword = sc;
    }
    const best = Math.max(onLabel ?? -1, onKeyword === null ? -1 : onKeyword * KEYWORD_WEIGHT);
    if (best < 0) return null;
    total += best;
  }
  return total;
}

export interface ScopeProject {
  id: string;
  name: string;
}

/**
 * Splits a leading `@project` scope off the query. The project is the one
 * whose name the text after `@` starts with (case-insensitive, longest name
 * first, so "@client a infra" picks "client a" over "client"), followed by a
 * space or the end. Without an exact name the first word is a prefix:
 * every project whose name starts with it is in scope. An `@` that names no
 * project scopes to nothing (an empty list says so), rather than silently
 * searching everything.
 */
export function parseProjectScope(
  query: string,
  projects: readonly ScopeProject[],
): { scope: ReadonlySet<string> | null; text: string } {
  const trimmed = query.trimStart();
  if (!trimmed.startsWith('@')) return { scope: null, text: query.trim() };
  const after = trimmed.slice(1);
  const lower = after.toLowerCase();
  const byLength = [...projects].sort((a, b) => b.name.length - a.name.length);
  for (const p of byLength) {
    const name = p.name.toLowerCase();
    if (lower.startsWith(name) && (lower.length === name.length || lower[name.length] === ' ')) {
      return { scope: new Set([p.id]), text: after.slice(name.length).trim() };
    }
  }
  const [token = '', ...rest] = after.split(/\s+/);
  const t = token.toLowerCase();
  const ids = projects.filter((p) => t.length > 0 && p.name.toLowerCase().startsWith(t)).map((p) => p.id);
  return { scope: new Set(ids), text: rest.join(' ').trim() };
}

/**
 * The results for `query`. Without a query (and no scope) the items come back
 * as given. With one, items that match are sorted by score, then by urgency,
 * then by their given order. With a scope only items of a project in scope
 * are kept (a scope with no text lists all of them, in the given order with
 * the most urgent first).
 */
export function rankItems<T extends SearchableItem>(
  items: readonly T[],
  query: string,
  projects: readonly ScopeProject[],
): T[] {
  const { scope, text } = parseProjectScope(query, projects);
  if (scope === null && text.length === 0) return [...items];
  const pool = scope === null ? items : items.filter((i) => i.projectId !== undefined && scope.has(i.projectId));
  const scored: { item: T; score: number; idx: number }[] = [];
  pool.forEach((item, idx) => {
    const score = scoreItem(item, text);
    if (score !== null) scored.push({ item, score, idx });
  });
  scored.sort((a, b) =>
    b.score - a.score
    || (a.item.attentionRank ?? Infinity) - (b.item.attentionRank ?? Infinity)
    || a.idx - b.idx);
  return scored.map((s) => s.item);
}

/** The muted context line of a session row: the parts that exist, joined. */
export function sessionMeta(parts: { project?: string; branch?: string; agents?: readonly string[] }): string {
  return [parts.project, parts.branch, ...(parts.agents ?? [])].filter((p): p is string => !!p && p.trim().length > 0).join(' · ');
}
