// Winch slice 02: the palette's search, scope and ranking (pure).
import { describe, it, expect } from 'vitest';
import { fuzzyScore, KEYWORD_WEIGHT, parseProjectScope, rankItems, scoreItem, sessionMeta, type SearchableItem } from '../paletteSearch';

const PROJECTS = [
  { id: 'p-winch', name: 'winch' },
  { id: 'p-client', name: 'client' },
  { id: 'p-client-a', name: 'client a' },
  { id: 'p-infra', name: 'infra tools' },
];
type Row = SearchableItem & { id: string };
const ids = (rows: Row[]) => rows.map((r) => r.id);

describe('fuzzyScore', () => {
  it('matches characters in order, rewarding runs and word starts', () => {
    expect(fuzzyScore('Split Right', 'spr')).not.toBeNull();
    expect(fuzzyScore('Split Right', 'xyz')).toBeNull();
    expect(fuzzyScore('codex · tests', 'tests')!).toBeGreaterThan(fuzzyScore('contests', 'tests')!);
    expect(fuzzyScore('anything', '')).toBe(0);
  });
});

describe('scoreItem', () => {
  it('weights a keyword match below the same match on the label', () => {
    const onLabel = scoreItem({ label: 'api' }, 'api')!;
    const onKeyword = scoreItem({ label: 'zzz', keywords: ['api'] }, 'api')!;
    expect(onKeyword).toBeCloseTo(onLabel * KEYWORD_WEIGHT);
    expect(onLabel).toBeGreaterThan(onKeyword);
  });

  it('needs every word to match somewhere, label or keyword', () => {
    const row = { label: 'infra', keywords: ['client-a', 'main', 'Cursor'] };
    expect(scoreItem(row, 'client infra')).not.toBeNull();
    expect(scoreItem(row, 'cursor')).not.toBeNull();
    expect(scoreItem(row, 'client codex')).toBeNull();
  });

  it('scores an empty text as 0 (everything matches)', () => {
    expect(scoreItem({ label: 'x' }, '   ')).toBe(0);
  });
});

describe('parseProjectScope', () => {
  it('leaves a query without @ alone', () => {
    expect(parseProjectScope('  tests ', PROJECTS)).toEqual({ scope: null, text: 'tests' });
  });

  it('takes the exact project name, longest first, names with spaces included', () => {
    expect(parseProjectScope('@client a infra', PROJECTS)).toEqual({ scope: new Set(['p-client-a']), text: 'infra' });
    expect(parseProjectScope('@client infra', PROJECTS)).toEqual({ scope: new Set(['p-client']), text: 'infra' });
    expect(parseProjectScope('@Infra Tools', PROJECTS)).toEqual({ scope: new Set(['p-infra']), text: '' });
  });

  it('treats a partial first word as a prefix of every matching project', () => {
    expect(parseProjectScope('@cli tests', PROJECTS)).toEqual({ scope: new Set(['p-client', 'p-client-a']), text: 'tests' });
  });

  it('does not take a name that only starts the word (winchester is not winch)', () => {
    expect(parseProjectScope('@winchester', PROJECTS)).toEqual({ scope: new Set(), text: '' });
  });

  it('scopes to nothing for an unknown project or a bare @', () => {
    expect(parseProjectScope('@nope tests', PROJECTS).scope).toEqual(new Set());
    expect(parseProjectScope('@', PROJECTS).scope).toEqual(new Set());
  });
});

describe('rankItems', () => {
  const rows: Row[] = [
    { id: 'cmd', label: 'Split Right' },
    { id: 'w1', label: 'tests', projectId: 'p-winch', attentionRank: 3 },
    { id: 'w2', label: 'tests', projectId: 'p-client', attentionRank: 0 },
    { id: 'w3', label: 'api', projectId: 'p-client', keywords: ['client', 'fix-tests'], attentionRank: 5 },
    { id: 'p', label: 'client', projectId: 'p-client' },
  ];

  it('returns the items unchanged without a query', () => {
    expect(ids(rankItems(rows, '', PROJECTS))).toEqual(['cmd', 'w1', 'w2', 'w3', 'p']);
    expect(ids(rankItems(rows, '   ', PROJECTS))).toEqual(['cmd', 'w1', 'w2', 'w3', 'p']);
  });

  it('puts the session that needs you first at an equal score, label matches before keyword ones', () => {
    expect(ids(rankItems(rows, 'tests', PROJECTS))).toEqual(['w2', 'w1', 'w3']);
  });

  it('scopes to a project, and lists all of it (urgent first) with no text', () => {
    expect(ids(rankItems(rows, '@client', PROJECTS))).toEqual(['w2', 'w3', 'p']);
    expect(ids(rankItems(rows, '@client tests', PROJECTS))).toEqual(['w2', 'w3']);
    expect(ids(rankItems(rows, '@nope', PROJECTS))).toEqual([]);
  });

  it('ranks 200 sessions well inside one frame', () => {
    const many: Row[] = Array.from({ length: 200 }, (_, i) => ({
      id: `w${i}`,
      label: `session ${i} ${['claude', 'codex', 'grok', 'cursor'][i % 4]}`,
      keywords: [`project-${i % 12}`, `feature/branch-${i}`, 'Claude Code'],
      projectId: `p${i % 12}`,
      attentionRank: i % 6,
    }));
    const t0 = performance.now();
    for (const q of ['s', 'se', 'ses', 'sess', 'codex', 'branch-1', 'project-3 codex']) rankItems(many, q, []);
    // Seven keystrokes; a generous bound so a slow CI box does not flake.
    expect((performance.now() - t0) / 7).toBeLessThan(16);
  });
});

describe('sessionMeta', () => {
  it('joins the parts that exist', () => {
    expect(sessionMeta({ project: 'winch', branch: 'main', agents: ['Claude Code', 'Codex'] })).toBe('winch · main · Claude Code · Codex');
    expect(sessionMeta({ branch: 'main' })).toBe('main');
    expect(sessionMeta({ project: ' ', agents: [] })).toBe('');
  });
});
