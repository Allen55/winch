// @vitest-environment jsdom
//
// Winch slice 02 (docs/winch/slices/02-project-aware-palette.md): the Ctrl+K
// palette finds sessions by project, branch and agent, scopes with @project,
// lists projects as rows of their own, gives duplicate names their project as
// context, and puts the session that needs the user first.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createElement, act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useStore } from '../../../stores';
import CommandPalette from '../CommandPalette';
import type { Pane, Workspace } from '../../../../shared/types';
import type { WorkspaceGroup } from '../../../../shared/workspaceGroups';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function ws(id: string, name: string, opts: { groupId?: string; branch?: string } = {}): Workspace {
  const pane: Pane = {
    id: `${id}-p`,
    type: 'leaf',
    surfaces: [{ id: `${id}-s`, ptyId: `pty-${id}`, title: name, shell: 'pwsh', cwd: '/repo', surfaceType: 'terminal' }],
    activeSurfaceId: `${id}-s`,
  };
  return {
    id, name, rootPane: pane, activePaneId: pane.id,
    ...(opts.groupId ? { groupId: opts.groupId } : {}),
    ...(opts.branch ? { metadata: { gitBranch: opts.branch } } : {}),
  };
}

const GROUPS: WorkspaceGroup[] = [
  { id: 'g-winch', name: 'winch', color: 'red' },
  { id: 'g-client', name: 'client-a', collapsed: true },
  { id: 'g-empty', name: 'empty project' },
];

let container: HTMLDivElement;
let root: Root;

function open(extra: Record<string, unknown> = {}): void {
  act(() => {
    useStore.setState({
      ...useStore.getInitialState(),
      locale: 'en',
      workspaces: [
        ws('a', 'tests', { groupId: 'g-winch', branch: 'main' }),
        ws('b', 'tests', { groupId: 'g-client', branch: 'feature/checkout' }),
        ws('c', 'infra', { groupId: 'g-client', branch: 'main' }),
        ws('d', 'scratch'),
      ],
      workspaceGroups: GROUPS,
      activeWorkspaceId: 'd',
      surfaceAgent: { 'pty-a': { name: 'Claude Code' }, 'pty-b': { name: 'Codex' }, 'pty-c': { name: 'Cursor' } },
      surfaceAgentStatus: { 'pty-a': 'running', 'pty-b': 'awaiting_input', 'pty-c': 'running' },
      commandPaletteVisible: true,
      ...extra,
    } as never);
  });
  act(() => root.render(createElement(CommandPalette)));
}

function type(text: string): void {
  const input = container.querySelector('input') as HTMLInputElement;
  act(() => {
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    setValue.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** The listed rows as "label | meta". */
function rows(): string[] {
  return Array.from(container.querySelectorAll<HTMLElement>('.overflow-y-auto > div button')).map((b) => {
    const spans = b.querySelectorAll('span.truncate');
    const label = spans[0]?.textContent ?? '';
    const meta = b.querySelector('[data-palette-meta]')?.textContent;
    return meta ? `${label} | ${meta}` : label;
  });
}

function clickRow(label: string): void {
  const button = Array.from(container.querySelectorAll<HTMLElement>('.overflow-y-auto > div button'))
    .find((b) => b.querySelector('span.truncate')?.textContent === label);
  if (!button) throw new Error(`no row ${label}`);
  act(() => { button.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
}

beforeEach(() => {
  Element.prototype.scrollIntoView = () => { /* jsdom has no layout */ };
  (window as unknown as { electronAPI: unknown }).electronAPI = {
    plugins: { list: async () => ({ plugins: [], failures: [] }) },
  };
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  act(() => useStore.setState(useStore.getInitialState()));
  delete (window as unknown as { electronAPI?: unknown }).electronAPI;
});

describe('CommandPalette: projects (Winch slice 02)', () => {
  it('gives duplicate session names their project, branch and agent as context, and the one that needs you first', () => {
    open();
    type('tests');
    expect(rows().slice(0, 2)).toEqual([
      'tests | client-a · feature/checkout · Codex',
      'tests | winch · main · Claude Code',
    ]);
  });

  it('finds a session by branch and by agent', () => {
    open();
    type('checkout');
    expect(rows()[0]).toBe('tests | client-a · feature/checkout · Codex');
    type('cursor');
    expect(rows()[0]).toBe('infra | client-a · main · Cursor');
  });

  it('draws the status mark on session rows', () => {
    open();
    type('tests');
    const first = container.querySelector('.overflow-y-auto > div button')!;
    expect(first.querySelector('[data-status-mark="ring"]')).not.toBeNull();
  });

  it('@project lists only that project, and narrows further with text', () => {
    open();
    type('@client-a');
    expect(rows()).toEqual([
      'tests | client-a · feature/checkout · Codex',
      'infra | client-a · main · Cursor',
      'client-a | 2 sessions',
    ]);
    type('@client-a infra');
    expect(rows()).toEqual(['infra | client-a · main · Cursor']);
    type('@nothing');
    expect(rows()).toEqual([]);
  });

  it('a project row opens the folded project and selects its first session', () => {
    open();
    type('client');
    clickRow('client-a');
    const st = useStore.getState();
    expect(st.workspaceGroups.find((g) => g.id === 'g-client')?.collapsed).toBeUndefined();
    expect(st.activeWorkspaceId).toBe('b');
    expect(st.commandPaletteVisible).toBe(false);
  });

  it('an empty project only opens', () => {
    open();
    type('empty');
    expect(rows()).toContain('empty project | 0 sessions');
    clickRow('empty project');
    expect(useStore.getState().activeWorkspaceId).toBe('d');
  });

  it('a session in no project, and with no metadata, has no context line', () => {
    open();
    type('scratch');
    expect(rows()[0]).toBe('scratch');
  });

  it('activates a session from the keyboard', () => {
    open();
    type('infra');
    const input = container.querySelector('input') as HTMLInputElement;
    act(() => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    expect(useStore.getState().activeWorkspaceId).toBe('c');
  });
});
