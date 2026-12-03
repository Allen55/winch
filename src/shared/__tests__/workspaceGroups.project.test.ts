// Winch project tree (slice 1): the project fields on a workspace group
// (color, pinned, folder), their load boundary, the migration from sessions
// saved before projects existed, and the pin-aware reorder.
import { describe, it, expect } from 'vitest';
import {
  moveWorkspaceGroup,
  normalizeProjectFolder,
  normalizeWorkspaceGroups,
  pinnedGroupsFirst,
  PROJECT_FOLDER_MAX,
  type WorkspaceGroup,
} from '../workspaceGroups';

const g = (id: string, extra: Partial<WorkspaceGroup> = {}): WorkspaceGroup => ({ id, name: id.toUpperCase(), ...extra });
const ids = (groups: readonly WorkspaceGroup[] | null) => groups?.map((x) => x.id) ?? null;

describe('normalizeWorkspaceGroups: project fields', () => {
  it('keeps a known color, an exact pin and a usable folder', () => {
    expect(normalizeWorkspaceGroups([
      { id: 'a', name: 'Winch', color: 'red', pinned: true, folder: '  C:\\src\\winch  ' },
    ])).toEqual([{ id: 'a', name: 'Winch', color: 'red', pinned: true, folder: 'C:\\src\\winch' }]);
  });

  it('drops an unknown color, a truthy non-true pin and an unusable folder', () => {
    expect(normalizeWorkspaceGroups([
      { id: 'a', name: 'A', color: 'chartreuse', pinned: 'yes', folder: '' },
      { id: 'b', name: 'B', color: 7, pinned: 1, folder: 'x'.repeat(PROJECT_FOLDER_MAX + 1) },
      { id: 'c', name: 'C', folder: 'C:\\a\nb' },
    ])).toEqual([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]);
  });

  it('moves pinned projects to the front, each part keeping its order', () => {
    const out = normalizeWorkspaceGroups([
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B', pinned: true },
      { id: 'c', name: 'C' },
      { id: 'd', name: 'D', pinned: true },
    ]);
    expect(ids(out)).toEqual(['b', 'd', 'a', 'c']);
  });

  it('migrates a pre-project session: groups load unchanged as projects', () => {
    const saved = [{ id: 'grp-1', name: 'Client A', collapsed: true }, { id: 'grp-2', name: 'Client B' }];
    expect(normalizeWorkspaceGroups(saved)).toEqual(saved);
  });

  it('migrates a session with no groups at all to no projects', () => {
    expect(normalizeWorkspaceGroups(undefined)).toEqual([]);
  });
});

describe('normalizeProjectFolder', () => {
  it('trims and keeps a path, refuses everything else', () => {
    expect(normalizeProjectFolder(' /home/me/src ')).toBe('/home/me/src');
    expect(normalizeProjectFolder('   ')).toBeUndefined();
    expect(normalizeProjectFolder(42)).toBeUndefined();
    expect(normalizeProjectFolder('a\0b')).toBeUndefined();
  });
});

describe('pinnedGroupsFirst', () => {
  it('is stable inside each part', () => {
    expect(ids(pinnedGroupsFirst([g('a'), g('b', { pinned: true }), g('c'), g('d', { pinned: true })]))).toEqual(['b', 'd', 'a', 'c']);
  });
});

describe('moveWorkspaceGroup', () => {
  const list = [g('p1', { pinned: true }), g('p2', { pinned: true }), g('a'), g('b'), g('c')];

  it('reorders inside the unpinned part', () => {
    expect(ids(moveWorkspaceGroup(list, 4, 2))).toEqual(['p1', 'p2', 'c', 'a', 'b']);
  });

  it('reorders inside the pinned part', () => {
    expect(ids(moveWorkspaceGroup(list, 1, 0))).toEqual(['p2', 'p1', 'a', 'b', 'c']);
  });

  it('pins when asked and lands inside the pinned prefix', () => {
    const out = moveWorkspaceGroup(list, 3, 1, true);
    expect(ids(out)).toEqual(['p1', 'b', 'p2', 'a', 'c']);
    expect(out?.find((x) => x.id === 'b')?.pinned).toBe(true);
  });

  it('unpins when asked and lands after the pinned prefix', () => {
    const out = moveWorkspaceGroup(list, 0, 3, false);
    expect(ids(out)).toEqual(['p2', 'a', 'b', 'p1', 'c']);
    expect(out?.find((x) => x.id === 'p1')).not.toHaveProperty('pinned');
  });

  it('keeps the pinned prefix when an unpinned project is dragged above it', () => {
    expect(ids(moveWorkspaceGroup(list, 4, 0))).toEqual(['p1', 'p2', 'c', 'a', 'b']);
  });

  it('pins in place (same index, pin flips)', () => {
    const out = moveWorkspaceGroup(list, 2, 2, true);
    expect(ids(out)).toEqual(['p1', 'p2', 'a', 'b', 'c']);
    expect(out?.[2].pinned).toBe(true);
  });

  it('returns null for a no-op or out-of-range move, and never mutates the input', () => {
    const before = JSON.stringify(list);
    expect(moveWorkspaceGroup(list, 2, 2)).toBeNull();
    // The first unpinned project dragged above the pinned ones lands where it was.
    expect(moveWorkspaceGroup(list, 2, 0)).toBeNull();
    expect(moveWorkspaceGroup(list, -1, 0)).toBeNull();
    expect(moveWorkspaceGroup(list, 0, 9)).toBeNull();
    expect(JSON.stringify(list)).toBe(before);
  });
});
