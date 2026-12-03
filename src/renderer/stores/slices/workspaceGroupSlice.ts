// Workspace groups slice (#3069) — the user's named sidebar groups and the
// verbs that file workspaces under them. Display-only: nothing here touches
// sessions, agents, settle / snooze or the stored workspace order.
//
// PERSISTED: `workspaceGroups` is saved with the session (AppLayout
// buildSessionData) and normalized on load (workspaceSlice loadSession); a
// workspace's membership is its own `groupId`, saved with the workspace.
//
// Winch: the user sees each group as a Project (color, pin, folder; see
// shared/workspaceGroups.ts). Rows in no project are listed under "Unsorted"
// once a project exists; `unsortedCollapsed` is that header's fold state,
// persisted with the session like a group's own `collapsed`.

import type { StateCreator } from 'zustand';
import type { StoreState } from '../index';
import { generateId, type Workspace } from '../../../shared/types';
import { isShadowWorkspaceId } from '../../../shared/pcRail';
import {
  moveWorkspaceGroup,
  normalizeProjectFolder,
  normalizeWorkspaceGroupName,
  pinnedGroupsFirst,
  PROJECT_DEFAULT_COLOR,
  WORKSPACE_GROUPS_MAX,
  type WorkspaceGroup,
} from '../../../shared/workspaceGroups';
import { normalizeWorkspaceColor, type WorkspaceColorId } from '../../../shared/workspaceColors';

export interface WorkspaceGroupSlice {
  /** The user's groups, in the order the sidebar shows them. */
  workspaceGroups: WorkspaceGroup[];
  /** TRANSIENT: the group whose header shows its name field (set right after
   *  "New group…" so the user can name it in place). */
  workspaceGroupRenamingId: string | null;
  /**
   * Make a group and, when `workspaceId` is given, file that workspace under
   * it. Returns the new id, or null when the name is empty or the cap is hit.
   */
  createWorkspaceGroup: (name: string, workspaceId?: string) => string | null;
  /** An empty name is refused (the old name stays). */
  renameWorkspaceGroup: (groupId: string, name: string) => void;
  /** The group goes; its workspaces return to the top level, still open. */
  deleteWorkspaceGroup: (groupId: string) => void;
  setWorkspaceGroupCollapsed: (groupId: string, collapsed: boolean) => void;
  /** File the workspace under `groupId`, or (undefined) back at the top level. */
  moveWorkspaceToGroup: (workspaceId: string, groupId: string | undefined) => void;
  setWorkspaceGroupRenaming: (groupId: string | null) => void;
  /** PERSISTED: the "Unsorted" header is folded. */
  unsortedCollapsed: boolean;
  setUnsortedCollapsed: (collapsed: boolean) => void;
  /** Set the project's color; undefined (or an unknown id) clears it. */
  setWorkspaceGroupColor: (groupId: string, color: WorkspaceColorId | undefined) => void;
  /** Pin goes to the end of the pinned projects; unpin to the top of the rest. */
  setWorkspaceGroupPinned: (groupId: string, pinned: boolean) => void;
  /**
   * Drag-reorder: move the project at `fromIndex` to `toIndex` (indices into
   * `workspaceGroups`). `pin` set = the drop also pins or unpins it.
   */
  reorderWorkspaceGroup: (fromIndex: number, toIndex: number, pin?: boolean) => void;
  /** Set the project's folder; undefined or an unusable path clears it. */
  setWorkspaceGroupFolder: (groupId: string, folder: string | undefined) => void;
}

/** A row that can be filed: a local workspace (a shadow is another computer's). */
function fileable(state: StoreState, workspaceId: string): Workspace | undefined {
  if (isShadowWorkspaceId(workspaceId)) return undefined;
  return state.workspaces.find((w: Workspace) => w.id === workspaceId);
}

export const createWorkspaceGroupSlice: StateCreator<
  StoreState,
  [['zustand/immer', never]],
  [],
  WorkspaceGroupSlice
> = (set, get) => ({
  workspaceGroups: [],
  workspaceGroupRenamingId: null,
  unsortedCollapsed: false,

  createWorkspaceGroup: (name, workspaceId) => {
    const label = normalizeWorkspaceGroupName(name);
    if (!label || get().workspaceGroups.length >= WORKSPACE_GROUPS_MAX) return null;
    const id = generateId('grp');
    set((state: StoreState) => {
      state.workspaceGroups.push({ id, name: label, color: PROJECT_DEFAULT_COLOR });
      if (workspaceId) {
        const ws = fileable(state, workspaceId);
        if (ws) ws.groupId = id;
      }
    });
    return id;
  },

  renameWorkspaceGroup: (groupId, name) => set((state: StoreState) => {
    const label = normalizeWorkspaceGroupName(name);
    const group = state.workspaceGroups.find((g) => g.id === groupId);
    if (group && label) group.name = label;
  }),

  deleteWorkspaceGroup: (groupId) => set((state: StoreState) => {
    if (!state.workspaceGroups.some((g) => g.id === groupId)) return;
    state.workspaceGroups = state.workspaceGroups.filter((g) => g.id !== groupId);
    for (const ws of state.workspaces) {
      if (ws.groupId === groupId) delete ws.groupId;
    }
    if (state.workspaceGroupRenamingId === groupId) state.workspaceGroupRenamingId = null;
  }),

  setWorkspaceGroupCollapsed: (groupId, collapsed) => set((state: StoreState) => {
    const group = state.workspaceGroups.find((g) => g.id === groupId);
    if (!group) return;
    if (collapsed) group.collapsed = true;
    else delete group.collapsed;
  }),

  moveWorkspaceToGroup: (workspaceId, groupId) => set((state: StoreState) => {
    const ws = fileable(state, workspaceId);
    if (!ws) return;
    if (groupId === undefined) {
      delete ws.groupId;
      return;
    }
    const group = state.workspaceGroups.find((g) => g.id === groupId);
    if (!group) return;
    // A folded group stays folded (#3273): its open or folded state is the
    // owner's, and the header's count rising shows where the row went.
    ws.groupId = groupId;
  }),

  setWorkspaceGroupRenaming: (groupId) => set((state: StoreState) => {
    state.workspaceGroupRenamingId = groupId;
  }),

  setUnsortedCollapsed: (collapsed) => set((state: StoreState) => {
    state.unsortedCollapsed = collapsed;
  }),

  setWorkspaceGroupColor: (groupId, color) => set((state: StoreState) => {
    const group = state.workspaceGroups.find((g) => g.id === groupId);
    if (!group) return;
    const tag = normalizeWorkspaceColor(color);
    if (tag) group.color = tag;
    else delete group.color;
  }),

  setWorkspaceGroupPinned: (groupId, pinned) => set((state: StoreState) => {
    const group = state.workspaceGroups.find((g) => g.id === groupId);
    if (!group || (group.pinned === true) === pinned) return;
    // Taken out and put back at the boundary: the end of the pinned projects
    // when pinning, the top of the rest when unpinning.
    const others = state.workspaceGroups.filter((g) => g.id !== groupId);
    const boundary = others.filter((g) => g.pinned === true).length;
    if (pinned) group.pinned = true;
    else delete group.pinned;
    others.splice(boundary, 0, group);
    state.workspaceGroups = pinnedGroupsFirst(others);
  }),

  reorderWorkspaceGroup: (fromIndex, toIndex, pin) => set((state: StoreState) => {
    const next = moveWorkspaceGroup(state.workspaceGroups, fromIndex, toIndex, pin);
    if (next) state.workspaceGroups = next;
  }),

  setWorkspaceGroupFolder: (groupId, folder) => set((state: StoreState) => {
    const group = state.workspaceGroups.find((g) => g.id === groupId);
    if (!group) return;
    const path = normalizeProjectFolder(folder);
    if (path) group.folder = path;
    else delete group.folder;
  }),
});
