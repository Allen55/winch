// #3069 — sidebar workspace groups: create, rename, delete, collapse, move,
// and the save/load round trip. Grouping is display-only, so none of these
// may change the stored workspace order or close anything.
import { describe, it, expect, beforeEach } from 'vitest';
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { createWorkspaceSlice, type WorkspaceSlice } from '../workspaceSlice';
import { createUISlice, type UISlice } from '../uiSlice';
import { createWorkspaceGroupSlice, type WorkspaceGroupSlice } from '../workspaceGroupSlice';
import { createWorkspace, type SessionData, type Workspace } from '../../../../shared/types';

type TestState = WorkspaceSlice & UISlice & WorkspaceGroupSlice & { multiviewIds: string[] };

function createTestStore(initialWorkspaces: Workspace[], activeId: string) {
  return create<TestState>()(
    immer((...args) => ({
      // @ts-expect-error — minimal test store doesn't match full StoreState
      ...createWorkspaceSlice(...args),
      // @ts-expect-error — same
      ...createUISlice(...args),
      // @ts-expect-error — same
      ...createWorkspaceGroupSlice(...args),
      workspaces: initialWorkspaces,
      activeWorkspaceId: activeId,
      multiviewIds: [],
    })),
  );
}

describe('workspace groups', () => {
  let store: ReturnType<typeof createTestStore>;
  let a: Workspace;
  let b: Workspace;
  let c: Workspace;
  const order = () => store.getState().workspaces.map((w) => w.id);
  const groupOf = (id: string) => store.getState().workspaces.find((w) => w.id === id)?.groupId;

  beforeEach(() => {
    a = createWorkspace('A', 1);
    b = createWorkspace('B', 2);
    c = createWorkspace('C', 3);
    store = createTestStore([a, b, c], a.id);
  });

  it('creates a group and files the workspace under it, without moving it', () => {
    const before = order();
    const id = store.getState().createWorkspaceGroup('  Client A ', b.id);
    expect(id).toBeTruthy();
    expect(store.getState().workspaceGroups).toEqual([{ id, name: 'Client A', color: 'red' }]);
    expect(groupOf(b.id)).toBe(id);
    expect(order()).toEqual(before);
  });

  it('refuses an empty name', () => {
    expect(store.getState().createWorkspaceGroup('   ', a.id)).toBeNull();
    expect(store.getState().workspaceGroups).toEqual([]);
    expect(groupOf(a.id)).toBeUndefined();
  });

  it('renames, but keeps the old name for an empty one', () => {
    const id = store.getState().createWorkspaceGroup('Old')!;
    store.getState().renameWorkspaceGroup(id, 'New');
    expect(store.getState().workspaceGroups[0].name).toBe('New');
    store.getState().renameWorkspaceGroup(id, '  ');
    expect(store.getState().workspaceGroups[0].name).toBe('New');
  });

  it('moves a workspace between groups and back to the top level', () => {
    const g1 = store.getState().createWorkspaceGroup('One')!;
    const g2 = store.getState().createWorkspaceGroup('Two')!;
    store.getState().moveWorkspaceToGroup(a.id, g1);
    expect(groupOf(a.id)).toBe(g1);
    store.getState().moveWorkspaceToGroup(a.id, g2);
    expect(groupOf(a.id)).toBe(g2);
    store.getState().moveWorkspaceToGroup(a.id, undefined);
    expect(groupOf(a.id)).toBeUndefined();
  });

  it('ignores a move to a group that does not exist, or of an unknown workspace', () => {
    store.getState().moveWorkspaceToGroup(a.id, 'grp-nope');
    expect(groupOf(a.id)).toBeUndefined();
    const g = store.getState().createWorkspaceGroup('One')!;
    store.getState().moveWorkspaceToGroup('ws-nope', g);
    expect(store.getState().workspaces.every((w) => w.groupId === undefined)).toBe(true);
  });

  it('keeps a folded group folded when a workspace is moved into it (#3273)', () => {
    const g = store.getState().createWorkspaceGroup('One')!;
    store.getState().setWorkspaceGroupCollapsed(g, true);
    expect(store.getState().workspaceGroups[0].collapsed).toBe(true);
    store.getState().moveWorkspaceToGroup(c.id, g);
    expect(store.getState().workspaces.find((w) => w.id === c.id)?.groupId).toBe(g);
    expect(store.getState().workspaceGroups[0].collapsed).toBe(true);
  });

  it('keeps an open group open when a workspace is moved into it', () => {
    const g = store.getState().createWorkspaceGroup('One')!;
    store.getState().moveWorkspaceToGroup(c.id, g);
    expect(store.getState().workspaceGroups[0].collapsed).toBeUndefined();
  });

  it('deleting a group returns its workspaces to the top level, all still open', () => {
    const g1 = store.getState().createWorkspaceGroup('One', a.id)!;
    const g2 = store.getState().createWorkspaceGroup('Two', b.id)!;
    store.getState().moveWorkspaceToGroup(c.id, g1);
    store.getState().setWorkspaceGroupRenaming(g1);
    const before = order();
    store.getState().deleteWorkspaceGroup(g1);
    expect(store.getState().workspaceGroups.map((g) => g.id)).toEqual([g2]);
    expect(groupOf(a.id)).toBeUndefined();
    expect(groupOf(c.id)).toBeUndefined();
    expect(groupOf(b.id)).toBe(g2);
    expect(order()).toEqual(before);
    expect(store.getState().workspaceGroupRenamingId).toBeNull();
  });

  it('a duplicate is listed under the same group as its source', () => {
    const g = store.getState().createWorkspaceGroup('One', b.id)!;
    store.getState().duplicateWorkspace(b.id);
    const copy = store.getState().workspaces.find((w) => w.id !== a.id && w.id !== b.id && w.id !== c.id);
    expect(copy?.groupId).toBe(g);
  });

  it('round-trips through a saved session, dropping memberships of unknown groups', () => {
    const g1 = store.getState().createWorkspaceGroup('Client A', a.id)!;
    store.getState().createWorkspaceGroup('Infra', b.id);
    store.getState().setWorkspaceGroupCollapsed(g1, true);
    const saved = JSON.parse(JSON.stringify({
      workspaces: store.getState().workspaces.map((w) => (w.id === c.id ? { ...w, groupId: 'grp-gone' } : w)),
      activeWorkspaceId: store.getState().activeWorkspaceId,
      sidebarVisible: true,
      // A hand-edited stray entry is dropped, the rest kept in order.
      workspaceGroups: [...store.getState().workspaceGroups, { id: 7, name: 'bad' }],
    })) as SessionData;

    const restored = createTestStore([], '');
    restored.getState().loadSession(saved);
    const st = restored.getState();
    expect(st.workspaceGroups).toEqual(store.getState().workspaceGroups);
    expect(st.workspaceGroups[0].collapsed).toBe(true);
    const restoredGroupOf = (id: string) => st.workspaces.find((w) => w.id === id)?.groupId;
    expect(restoredGroupOf(a.id)).toBe(g1);
    expect(restoredGroupOf(b.id)).toBe(st.workspaceGroups[1].id);
    expect(restoredGroupOf(c.id)).toBeUndefined();
    expect(st.workspaceGroupRenamingId).toBeNull();
  });

  it('loads a session saved before groups existed as having none', () => {
    const restored = createTestStore([], '');
    restored.getState().loadSession({ workspaces: [a, b], activeWorkspaceId: a.id, sidebarVisible: true } as SessionData);
    expect(restored.getState().workspaceGroups).toEqual([]);
    expect(restored.getState().workspaces.every((w) => w.groupId === undefined)).toBe(true);
  });
});

// Winch project tree (slice 1): a group is a Project with a color, a pin, a
// folder and drag-reorder; rows in no project sit under "Unsorted".
describe('projects', () => {
  let store: ReturnType<typeof createTestStore>;
  let a: Workspace;
  let b: Workspace;
  const st = () => store.getState();
  const groupIds = () => st().workspaceGroups.map((g) => g.id);
  const group = (id: string) => st().workspaceGroups.find((g) => g.id === id);

  beforeEach(() => {
    a = createWorkspace('A', 1);
    b = createWorkspace('B', 2);
    store = createTestStore([a, b], a.id);
  });

  it('a new project starts red, unpinned, with no folder', () => {
    const id = st().createWorkspaceGroup('Winch')!;
    expect(group(id)).toEqual({ id, name: 'Winch', color: 'red' });
  });

  it('sets and clears the color, refusing an unknown id', () => {
    const id = st().createWorkspaceGroup('Winch')!;
    st().setWorkspaceGroupColor(id, 'teal');
    expect(group(id)?.color).toBe('teal');
    // @ts-expect-error — a stale or hand-made id clears instead of being stored
    st().setWorkspaceGroupColor(id, 'chartreuse');
    expect(group(id)).not.toHaveProperty('color');
    st().setWorkspaceGroupColor(id, 'blue');
    st().setWorkspaceGroupColor(id, undefined);
    expect(group(id)).not.toHaveProperty('color');
  });

  it('pins to the end of the pinned projects and unpins to the top of the rest', () => {
    const p1 = st().createWorkspaceGroup('P1')!;
    const p2 = st().createWorkspaceGroup('P2')!;
    const p3 = st().createWorkspaceGroup('P3')!;
    st().setWorkspaceGroupPinned(p3, true);
    expect(groupIds()).toEqual([p3, p1, p2]);
    st().setWorkspaceGroupPinned(p2, true);
    expect(groupIds()).toEqual([p3, p2, p1]);
    st().setWorkspaceGroupPinned(p3, false);
    expect(groupIds()).toEqual([p2, p3, p1]);
    expect(group(p3)).not.toHaveProperty('pinned');
    expect(group(p2)?.pinned).toBe(true);
  });

  it('pinning an already-pinned project changes nothing', () => {
    const p1 = st().createWorkspaceGroup('P1')!;
    const p2 = st().createWorkspaceGroup('P2')!;
    st().setWorkspaceGroupPinned(p1, true);
    const before = st().workspaceGroups;
    st().setWorkspaceGroupPinned(p1, true);
    st().setWorkspaceGroupPinned(p2, false);
    expect(st().workspaceGroups).toBe(before);
  });

  it('drag-reorders projects, keeping pinned ones first', () => {
    const p1 = st().createWorkspaceGroup('P1')!;
    const p2 = st().createWorkspaceGroup('P2')!;
    const p3 = st().createWorkspaceGroup('P3')!;
    st().reorderWorkspaceGroup(2, 0);
    expect(groupIds()).toEqual([p3, p1, p2]);
    st().setWorkspaceGroupPinned(p2, true);
    expect(groupIds()).toEqual([p2, p3, p1]);
    // An unpinned project dropped above the pinned one stays below it.
    st().reorderWorkspaceGroup(2, 0);
    expect(groupIds()).toEqual([p2, p1, p3]);
    // A drop beside a pinned project with pin=true pins it there.
    st().reorderWorkspaceGroup(2, 0, true);
    expect(groupIds()).toEqual([p3, p2, p1]);
    expect(group(p3)?.pinned).toBe(true);
  });

  it('reordering projects never touches the workspace order or membership', () => {
    const p1 = st().createWorkspaceGroup('P1', a.id)!;
    st().createWorkspaceGroup('P2', b.id);
    const order = st().workspaces.map((w) => w.id);
    st().reorderWorkspaceGroup(1, 0);
    expect(st().workspaces.map((w) => w.id)).toEqual(order);
    expect(st().workspaces.find((w) => w.id === a.id)?.groupId).toBe(p1);
  });

  it('sets and clears the folder', () => {
    const id = st().createWorkspaceGroup('Winch')!;
    st().setWorkspaceGroupFolder(id, '  C:\\src\\winch ');
    expect(group(id)?.folder).toBe('C:\\src\\winch');
    st().setWorkspaceGroupFolder(id, '   ');
    expect(group(id)).not.toHaveProperty('folder');
  });

  it('groups sessions: a workspace in no project is Unsorted (no groupId)', () => {
    const p = st().createWorkspaceGroup('P', a.id)!;
    expect(st().workspaces.find((w) => w.id === a.id)?.groupId).toBe(p);
    expect(st().workspaces.find((w) => w.id === b.id)?.groupId).toBeUndefined();
  });

  it('round-trips project fields and the Unsorted fold through a saved session', () => {
    const p1 = st().createWorkspaceGroup('P1', a.id)!;
    const p2 = st().createWorkspaceGroup('P2', b.id)!;
    st().setWorkspaceGroupPinned(p2, true);
    st().setWorkspaceGroupColor(p1, 'indigo');
    st().setWorkspaceGroupFolder(p2, '/home/me/src/p2');
    st().setUnsortedCollapsed(true);
    const saved = JSON.parse(JSON.stringify({
      workspaces: st().workspaces,
      activeWorkspaceId: a.id,
      sidebarVisible: true,
      workspaceGroups: st().workspaceGroups,
      unsortedCollapsed: st().unsortedCollapsed,
    })) as SessionData;

    const restored = createTestStore([], '');
    restored.getState().loadSession(saved);
    expect(restored.getState().workspaceGroups).toEqual([
      { id: p2, name: 'P2', color: 'red', pinned: true, folder: '/home/me/src/p2' },
      { id: p1, name: 'P1', color: 'indigo' },
    ]);
    expect(restored.getState().unsortedCollapsed).toBe(true);
  });

  it('migrates a wmux session (groups without project fields, no Unsorted flag)', () => {
    const restored = createTestStore([], '');
    restored.getState().loadSession({
      workspaces: [{ ...a, groupId: 'grp-old' }, b],
      activeWorkspaceId: a.id,
      sidebarVisible: true,
      workspaceGroups: [{ id: 'grp-old', name: 'Client A', collapsed: true }],
    } as SessionData);
    const s = restored.getState();
    expect(s.workspaceGroups).toEqual([{ id: 'grp-old', name: 'Client A', collapsed: true }]);
    expect(s.workspaces.find((w) => w.id === a.id)?.groupId).toBe('grp-old');
    expect(s.workspaces.find((w) => w.id === b.id)?.groupId).toBeUndefined();
    expect(s.unsortedCollapsed).toBe(false);
  });
});
