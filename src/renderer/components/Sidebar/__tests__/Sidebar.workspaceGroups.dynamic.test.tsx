// @vitest-environment jsdom
// #3069 — user-defined workspace groups in the sidebar: grouped rows list under
// a collapsible header with a count, pinned and settled rows keep their own
// places, and the row and header menus file, rename and delete.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import Sidebar from '../Sidebar';
import { EMPTY_FILTER } from '../workspaceFilter';
import { useStore } from '../../../stores';
import type { Pane, Workspace } from '../../../../shared/types';
import type { WorkspaceGroup } from '../../../../shared/workspaceGroups';
import type { WorkspaceSettleMap } from '../../../../shared/workspaceSettle';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function ws(id: string, groupId?: string): Workspace {
  const rootPane: Pane = {
    id: `${id}-p`, type: 'leaf', activeSurfaceId: `${id}-s`,
    surfaces: [{ id: `${id}-s`, ptyId: `pty-${id}`, title: '', shell: 'zsh', cwd: '/r', surfaceType: 'terminal' }],
  };
  return { id, name: id, rootPane, activePaneId: `${id}-p`, ...(groupId ? { groupId } : {}) };
}
function seed(opts: { groups: WorkspaceGroup[]; members?: Record<string, string>; pinned?: string[]; settle?: WorkspaceSettleMap; active?: string }) {
  act(() => useStore.setState({
    workspaces: ['a', 'b', 'c', 'd'].map((id) => ws(id, opts.members?.[id])),
    workspaceGroups: opts.groups,
    workspaceGroupRenamingId: null,
    activeWorkspaceId: opts.active ?? '',
    sidebarSearch: '',
    sidebarFilter: EMPTY_FILTER,
    activeRemoteKey: null,
    sidebarSortMode: 'manual',
    sidebarAttentionFirst: false,
    sidebarPinnedIds: opts.pinned ?? [],
    sidebarNewAt: {},
    missionByPaneGroup: {},
    fanoutLineage: {},
    fanoutSpawnOwner: {},
    workspaceSettle: { states: opts.settle ?? {}, idleDays: 3, hqWorkspaceId: null },
    workspaceSettleGroupsOpen: {},
  } as never));
}
const section = (id: string) => document.querySelector(`[data-workspace-group="${id}"]`) as HTMLElement | null;
const head = (id: string) => document.querySelector(`[data-workspace-group-head="${id}"]`) as HTMLButtonElement | null;
const rowsIn = (el: Element) => [...el.querySelectorAll('.sidebar-row')].map((r) => r.textContent?.match(/^[a-z]+/)?.[0]);
const topRows = () => [...document.querySelectorAll('.sidebar-row')]
  .filter((r) => !r.closest('[data-workspace-group]') && !r.closest('[data-workspace-settle-group]'))
  .map((r) => r.textContent?.match(/^[a-z]+/)?.[0]);
const row = (id: string) => [...document.querySelectorAll('.sidebar-row')].find((r) => r.textContent?.startsWith(id)) as HTMLElement;

let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  const stub = (): unknown => new Proxy(() => Promise.resolve([]), { get: (_t, key) => (key === 'then' ? undefined : key === 'onChanged' ? () => () => undefined : stub()) });
  (window as unknown as { electronAPI: unknown }).electronAPI = new Proxy({} as Record<string, unknown>, {
    get: (t, key: string) => (key in t ? t[key] : stub()),
  });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe('Sidebar workspace groups', () => {
  it('lists grouped rows under their header, pinned rows first and the rest after', () => {
    seed({
      groups: [{ id: 'g1', name: 'Client A' }, { id: 'g2', name: 'Infra' }],
      members: { b: 'g1', d: 'g1', c: 'g2', a: 'g2' },
      pinned: ['a'],
    });
    act(() => root.render(<Sidebar />));
    // a is pinned: pinned wins over its group.
    expect(topRows()).toEqual(['a']);
    expect(rowsIn(section('g1')!)).toEqual(['b', 'd']);
    expect(rowsIn(section('g2')!)).toEqual(['c']);
    expect(head('g1')!.textContent).toContain('Client A');
    expect(head('g1')!.textContent).toContain('2');
    expect(head('g1')!.getAttribute('aria-expanded')).toBe('true');
  });

  it('indents grouped rows one step on the guide; ungrouped rows sit under Unsorted (#3273, Winch)', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }], members: { b: 'g1', c: 'g1' } });
    act(() => root.render(<Sidebar />));
    const list = row('b').closest('[role="group"]') as HTMLElement;
    expect(list.getAttribute('aria-label')).toBe('Client A');
    expect(list.className).toContain('ml-[9px]');
    expect(list.className).toContain('border-l');
    expect(list.className).toContain('border-[var(--border-soft)]');
    expect(row('c').closest('[role="group"]')).toBe(list);
    // Winch: once a project exists, the rows in none are under "Unsorted",
    // on the same guide, so every row reads as belonging to some header.
    const unsorted = row('a').closest('[role="group"]') as HTMLElement;
    expect(unsorted.getAttribute('aria-label')).toBe('Unsorted');
    expect(row('d').closest('[role="group"]')).toBe(unsorted);
    expect(unsorted.className).toContain('border-l');
  });

  it('a settled workspace goes to Settled, not to its group', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }], members: { b: 'g1', c: 'g1' }, settle: { b: { settled: { at: 1, reason: 'manual' } } } });
    act(() => root.render(<Sidebar />));
    expect(rowsIn(section('g1')!)).toEqual(['c']);
    expect(document.querySelector('[data-workspace-settle-group="settled"]')).not.toBeNull();
  });

  it('collapses and expands from the header, and remembers it in the store', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }], members: { b: 'g1' } });
    act(() => root.render(<Sidebar />));
    act(() => { head('g1')!.click(); });
    expect(head('g1')!.getAttribute('aria-expanded')).toBe('false');
    expect(rowsIn(section('g1')!)).toEqual([]);
    expect(useStore.getState().workspaceGroups[0].collapsed).toBe(true);
    act(() => { head('g1')!.click(); });
    expect(rowsIn(section('g1')!)).toEqual(['b']);
  });

  it('draws an empty group with no count', () => {
    seed({ groups: [{ id: 'g1', name: 'Empty' }] });
    act(() => root.render(<Sidebar />));
    expect(head('g1')!.textContent).toBe('Empty');
    expect(topRows()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('the row menu files a workspace into an existing group and takes it out again', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }] });
    act(() => root.render(<Sidebar />));
    const openMenu = (id: string) => act(() => {
      row(id).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    openMenu('c');
    act(() => { (document.querySelector('[data-workspace-action="move-to-group"]') as HTMLButtonElement).click(); });
    act(() => { (document.querySelector('[data-workspace-group-option="g1"]') as HTMLButtonElement).click(); });
    expect(rowsIn(section('g1')!)).toEqual(['c']);

    openMenu('c');
    act(() => { (document.querySelector('[data-workspace-action="move-to-group"]') as HTMLButtonElement).click(); });
    act(() => { (document.querySelector('[data-workspace-group-option="none"]') as HTMLButtonElement).click(); });
    expect(rowsIn(section('g1')!)).toEqual([]);
    expect(topRows()).toContain('c');
  });

  it('"New project…" makes a red project holding the row and opens its name field', () => {
    seed({ groups: [] });
    act(() => root.render(<Sidebar />));
    act(() => {
      row('b').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    act(() => { (document.querySelector('[data-workspace-action="move-to-group"]') as HTMLButtonElement).click(); });
    act(() => { (document.querySelector('[data-workspace-group-option="new"]') as HTMLButtonElement).click(); });
    const [group] = useStore.getState().workspaceGroups;
    expect(group.name).toBe('New project');
    expect(group.color).toBe('red');
    expect(rowsIn(section(group.id)!)).toEqual(['b']);
    const input = document.querySelector('[data-testid="workspace-group-input"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    // Typing a name and pressing Enter renames the group in place.
    act(() => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setValue.call(input, 'Client B');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(useStore.getState().workspaceGroups[0].name).toBe('Client B');
    expect(document.querySelector('[data-testid="workspace-group-input"]')).toBeNull();
  });

  it('the header menu deletes a group after a confirm, its rows back in the list', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }], members: { b: 'g1', c: 'g1' } });
    act(() => root.render(<Sidebar />));
    act(() => {
      head('g1')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    act(() => { (document.querySelector('[data-workspace-group-action="delete"]') as HTMLButtonElement).click(); });
    // Not yet: the group holds rows, so the menu asks first.
    expect(section('g1')).not.toBeNull();
    act(() => { (document.querySelector('[data-testid="workspace-group-delete-confirm"]') as HTMLButtonElement).click(); });
    expect(section('g1')).toBeNull();
    expect(topRows()).toEqual(['a', 'b', 'c', 'd']);
    expect(useStore.getState().workspaces.map((w) => w.id)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('a filter opens a folded group so its matches show, without changing the stored state', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A', collapsed: true }, { id: 'g2', name: 'Empty' }], members: { b: 'g1', c: 'g1' } });
    act(() => root.render(<Sidebar />));
    expect(rowsIn(section('g1')!)).toEqual([]);
    act(() => useStore.getState().setSidebarSearch('b'));
    expect(rowsIn(section('g1')!)).toEqual(['b']);
    expect(useStore.getState().workspaceGroups[0].collapsed).toBe(true);
    // An empty group is not drawn while the list is narrowed.
    expect(section('g2')).toBeNull();
  });

  it('while a filter holds a group open, the header flips the stored state', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A', collapsed: true }], members: { b: 'g1', c: 'g1' } });
    act(() => root.render(<Sidebar />));
    act(() => useStore.getState().setSidebarSearch('b'));
    act(() => { head('g1')!.click(); });
    // An open group stores no `collapsed` flag.
    expect(useStore.getState().workspaceGroups[0].collapsed).toBeFalsy();
    act(() => useStore.getState().setSidebarSearch(''));
    expect(rowsIn(section('g1')!)).toEqual(['b', 'c']);
  });

  it('the delete confirm counts every member, including settled ones', () => {
    seed({
      groups: [{ id: 'g1', name: 'Client A' }],
      members: { b: 'g1', c: 'g1' },
      settle: { b: { settled: { at: 1, reason: 'manual' } }, c: { settled: { at: 1, reason: 'manual' } } },
    });
    act(() => root.render(<Sidebar />));
    act(() => {
      head('g1')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    act(() => { (document.querySelector('[data-workspace-group-action="delete"]') as HTMLButtonElement).click(); });
    // No row is drawn under the header, but two workspaces are filed here: ask first.
    expect(section('g1')).not.toBeNull();
    expect(document.querySelector('[data-workspace-group-menu]')?.textContent).toContain('2');
  });

  it('a folded group holding the open workspace says so on its header', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A', collapsed: true }, { id: 'g2', name: 'Infra', collapsed: true }], members: { b: 'g1', c: 'g2' }, active: 'b' });
    act(() => root.render(<Sidebar />));
    expect(head('g1')!.getAttribute('data-holds-active')).toBe('true');
    expect(head('g1')!.getAttribute('aria-label')).toContain('Holds the open workspace');
    expect(head('g2')!.getAttribute('data-holds-active')).toBeNull();
    act(() => { head('g1')!.click(); });
    expect(head('g1')!.getAttribute('data-holds-active')).toBeNull();
  });

  it('offers no "Move to group" on a pinned row', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }], pinned: ['a'] });
    act(() => root.render(<Sidebar />));
    const openMenu = (id: string) => act(() => {
      row(id).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
    });
    openMenu('a');
    expect(document.querySelector('[data-workspace-action="move-to-group"]')).toBeNull();
    act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    openMenu('b');
    expect(document.querySelector('[data-workspace-action="move-to-group"]')).not.toBeNull();
  });

  it('double-click renames in place; Escape keeps the old name', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }], members: { b: 'g1' } });
    act(() => root.render(<Sidebar />));
    act(() => { head('g1')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); });
    const input = document.querySelector('[data-testid="workspace-group-input"]') as HTMLInputElement;
    expect(input.value).toBe('Client A');
    act(() => {
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setValue.call(input, 'Other');
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(useStore.getState().workspaceGroups[0].name).toBe('Client A');
    expect(useStore.getState().workspaceGroupRenamingId).toBeNull();
  });

  it('Shift+F10 on a header opens its menu', () => {
    seed({ groups: [{ id: 'g1', name: 'Client A' }] });
    act(() => root.render(<Sidebar />));
    act(() => { head('g1')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true })); });
    expect(document.querySelector('[data-workspace-group-menu]')).not.toBeNull();
    expect(document.querySelector('[data-workspace-group-action="rename"]')).not.toBeNull();
  });

  // ── Winch project tree (slice 1) ───────────────────────────────────────
  const unsortedHead = () => document.querySelector('[data-unsorted-head]') as HTMLButtonElement | null;
  const openMenu = (id: string) => act(() => {
    head(id)!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }));
  });

  it('draws no Unsorted header while there are no projects (the wmux list as before)', () => {
    seed({ groups: [] });
    act(() => root.render(<Sidebar />));
    expect(unsortedHead()).toBeNull();
    expect(topRows()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('Unsorted folds from its header and remembers it in the store', () => {
    seed({ groups: [{ id: 'g1', name: 'P' }], members: { a: 'g1' } });
    act(() => useStore.setState({ unsortedCollapsed: false } as never));
    act(() => root.render(<Sidebar />));
    expect(unsortedHead()!.textContent).toContain('Unsorted');
    expect(unsortedHead()!.textContent).toContain('3');
    act(() => unsortedHead()!.click());
    expect(useStore.getState().unsortedCollapsed).toBe(true);
    expect(unsortedHead()!.getAttribute('aria-expanded')).toBe('false');
    expect(row('b')).toBeUndefined();
    act(() => unsortedHead()!.click());
    expect(useStore.getState().unsortedCollapsed).toBe(false);
  });

  it('draws the project color as a dot before the name, and none without a color', () => {
    seed({ groups: [{ id: 'g1', name: 'P1', color: 'red' }, { id: 'g2', name: 'P2' }], members: { a: 'g1', b: 'g2' } });
    act(() => root.render(<Sidebar />));
    expect(head('g1')!.querySelector('[data-project-color="red"]')).not.toBeNull();
    expect(head('g2')!.querySelector('[data-project-color]')).toBeNull();
  });

  it('the header menu sets the color and pins the project to the top', () => {
    seed({ groups: [{ id: 'g1', name: 'P1' }, { id: 'g2', name: 'P2' }], members: { a: 'g1', b: 'g2' } });
    act(() => root.render(<Sidebar />));
    openMenu('g2');
    act(() => { (document.querySelector('[data-project-color-option="teal"]') as HTMLButtonElement).click(); });
    expect(useStore.getState().workspaceGroups.find((g) => g.id === 'g2')?.color).toBe('teal');
    openMenu('g2');
    act(() => { (document.querySelector('[data-workspace-group-action="pin"]') as HTMLButtonElement).click(); });
    expect(useStore.getState().workspaceGroups.map((g) => g.id)).toEqual(['g2', 'g1']);
    const heads = [...document.querySelectorAll('[data-workspace-group-head]')].map((h) => h.getAttribute('data-workspace-group-head'));
    expect(heads).toEqual(['g2', 'g1']);
    expect(head('g2')!.getAttribute('aria-label')).toContain('pinned');
  });

  it('dropping a session row on a project header files it there; on Unsorted takes it out', () => {
    seed({ groups: [{ id: 'g1', name: 'P1' }], members: { a: 'g1' } });
    act(() => root.render(<Sidebar />));
    const drop = (target: Element, index: number) => act(() => {
      useStore.setState({ draggedWorkspaceIndex: index } as never);
      const dt = { types: ['text/plain'], dropEffect: 'none' } as unknown as DataTransfer;
      const over = new Event('dragover', { bubbles: true, cancelable: true }) as DragEvent;
      Object.defineProperty(over, 'dataTransfer', { value: dt });
      target.dispatchEvent(over);
      const ev = new Event('drop', { bubbles: true, cancelable: true }) as DragEvent;
      Object.defineProperty(ev, 'dataTransfer', { value: dt });
      target.dispatchEvent(ev);
    });
    // c (index 2) is Unsorted: dropped on P1's header it joins P1.
    drop(head('g1')!, 2);
    expect(useStore.getState().workspaces.find((w) => w.id === 'c')?.groupId).toBe('g1');
    expect(useStore.getState().draggedWorkspaceIndex).toBeNull();
    // a (index 0) is in P1: dropped on Unsorted it leaves the project.
    drop(unsortedHead()!, 0);
    expect(useStore.getState().workspaces.find((w) => w.id === 'a')?.groupId).toBeUndefined();
  });

  it('never files a pinned session by a drop', () => {
    seed({ groups: [{ id: 'g1', name: 'P1' }], members: { b: 'g1' }, pinned: ['a'] });
    act(() => root.render(<Sidebar />));
    act(() => {
      useStore.setState({ draggedWorkspaceIndex: 0 } as never);
      const ev = new Event('drop', { bubbles: true, cancelable: true }) as DragEvent;
      Object.defineProperty(ev, 'dataTransfer', { value: { types: ['text/plain'] } });
      head('g1')!.dispatchEvent(ev);
    });
    expect(useStore.getState().workspaces.find((w) => w.id === 'a')?.groupId).toBeUndefined();
  });

  // Winch slice 05: the worst CI state of the project's open PRs, from the PR
  // state each row already carries; nothing without one.
  it('the project header shows a failing check, a pending ring, and nothing when green', () => {
    const withPr = (checks: 'passing' | 'pending' | 'failing') => {
      act(() => useStore.setState((s) => ({
        workspaces: s.workspaces.map((w) => (w.id === 'b' ? { ...w, metadata: { pr: { number: 3, state: 'open', checks, url: 'https://github.com/o/r/pull/3' } } } : w)),
      })));
    };
    seed({ groups: [{ id: 'g1', name: 'Client A' }], members: { b: 'g1', d: 'g1' } });
    act(() => root.render(<Sidebar />));
    expect(head('g1')!.querySelector('[data-project-checks]')).toBeNull();
    withPr('failing');
    expect(head('g1')!.querySelector('[data-project-checks="failing"] [data-bucket="fail"]')).not.toBeNull();
    expect(head('g1')!.getAttribute('aria-label')).toContain('checks failing');
    withPr('pending');
    expect(head('g1')!.querySelector('[data-project-checks="pending"] [data-bucket="pending"]')).not.toBeNull();
    withPr('passing');
    expect(head('g1')!.querySelector('[data-project-checks]')).toBeNull();
  });
});
