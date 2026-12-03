// === Workspace groups ===
// Named, collapsible headers in the sidebar that the user files workspaces
// under (#3069). A group is DISPLAY-ONLY: it changes where a row is listed and
// nothing else. Sessions, agents, settle / snooze and the stored workspace
// order are untouched, so a settled workspace still goes to Settled and comes
// back under its group when it un-settles.
//
// Storage: each workspace carries an optional `groupId` (persisted with the
// workspace, like `color`), and the session holds the list of groups in the
// order they are shown. session.json is user-editable and may come from a
// newer build, so everything read from it passes through the normalizers
// below, which drop what they cannot use instead of failing the load.
//
// Winch: a group is shown to the user as a "Project". A project adds an
// optional color (from the workspace color set), a pin that keeps it above
// the unpinned projects, and an optional folder. Pinned projects are always a
// prefix of the list; normalizeWorkspaceGroups re-establishes that on load.

import { normalizeWorkspaceColor, type WorkspaceColorId } from './workspaceColors';

export interface WorkspaceGroup {
  id: string;
  /** User-chosen label, trimmed, 1..WORKSPACE_GROUP_NAME_MAX chars. */
  name: string;
  /** Folded in the sidebar. Absent = expanded. */
  collapsed?: boolean;
  /** Project color (a workspace color id). Absent = none. */
  color?: WorkspaceColorId;
  /** Pinned above the unpinned projects. Absent = not pinned. */
  pinned?: boolean;
  /** The project's folder, an absolute path as the user picked it. */
  folder?: string;
}

/** The color a new project starts with (owner decision, Winch slice 1). */
export const PROJECT_DEFAULT_COLOR: WorkspaceColorId = 'red';
/** Longer than any real path; a hand-edited giant value is dropped. */
export const PROJECT_FOLDER_MAX = 1024;

export const WORKSPACE_GROUP_NAME_MAX = 64;
/** Ids are generated (`generateId('grp')`); anything longer is not ours. */
export const WORKSPACE_GROUP_ID_MAX = 64;
/** A sanity cap for a hand-edited file, far above any real sidebar. */
export const WORKSPACE_GROUPS_MAX = 200;

/** The name as stored, or null when nothing usable is left. */
export function normalizeWorkspaceGroupName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  // One line: a pasted newline or tab would break the one-row header. A huge
  // hand-edited value is cut first, so folding never copies all of it; the
  // margin leaves room for the whitespace that folding removes.
  const name = raw.slice(0, WORKSPACE_GROUP_NAME_MAX * 4).replace(/\s+/g, ' ').trim()
    // Trimmed again: the cut can end on the space a fold left.
    .slice(0, WORKSPACE_GROUP_NAME_MAX).trim();
  return name.length > 0 ? name : null;
}

function isGroupId(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length > 0 && raw.length <= WORKSPACE_GROUP_ID_MAX;
}

/** The folder as stored, or undefined when it is not a usable path string. */
export function normalizeProjectFolder(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const folder = raw.trim();
  if (folder.length === 0 || folder.length > PROJECT_FOLDER_MAX || /[\r\n]/.test(folder) || folder.includes('\0')) return undefined;
  return folder;
}

/** Pinned groups first, each part in its own order (stable). */
export function pinnedGroupsFirst<T extends { pinned?: boolean }>(groups: readonly T[]): T[] {
  return [...groups.filter((g) => g.pinned === true), ...groups.filter((g) => g.pinned !== true)];
}

/**
 * Move the group at `fromIndex` to `toIndex` (indices into `groups`). With
 * `pin` set the moved group takes that pin state; otherwise it keeps its own.
 * The pinned prefix is restored afterwards, so a drop past the boundary lands
 * at the boundary. Returns null when nothing would change or an index is out
 * of range.
 */
export function moveWorkspaceGroup<T extends WorkspaceGroup>(
  groups: readonly T[],
  fromIndex: number,
  toIndex: number,
  pin?: boolean,
): T[] | null {
  if (fromIndex < 0 || fromIndex >= groups.length || toIndex < 0 || toIndex >= groups.length) return null;
  const moved = groups[fromIndex];
  const wasPinned = moved.pinned === true;
  const nextPinned = pin === undefined ? wasPinned : pin;
  if (fromIndex === toIndex && nextPinned === wasPinned) return null;
  const next = [...groups];
  next.splice(fromIndex, 1);
  const updated = { ...moved } as T;
  if (nextPinned) updated.pinned = true;
  else delete updated.pinned;
  next.splice(toIndex, 0, updated);
  const out = pinnedGroupsFirst(next);
  const same = out.every((g, i) => g.id === groups[i].id && (g.pinned === true) === (groups[i].pinned === true));
  return same ? null : out;
}

/**
 * The groups as loaded: well-formed entries only, each id once (first wins),
 * order kept, then pinned ones moved first. `collapsed` and `pinned` are kept
 * only when exactly `true`; an unknown color or unusable folder is dropped.
 */
export function normalizeWorkspaceGroups(raw: unknown): WorkspaceGroup[] {
  if (!Array.isArray(raw)) return [];
  const out: WorkspaceGroup[] = [];
  const seen = new Set<string>();
  for (const entry of raw) {
    if (out.length >= WORKSPACE_GROUPS_MAX) break;
    if (!entry || typeof entry !== 'object') continue;
    const { id, name, collapsed, color, pinned, folder } = entry as Record<string, unknown>;
    if (!isGroupId(id) || seen.has(id)) continue;
    const label = normalizeWorkspaceGroupName(name);
    if (!label) continue;
    seen.add(id);
    const tag = normalizeWorkspaceColor(color);
    const path = normalizeProjectFolder(folder);
    out.push({
      id,
      name: label,
      ...(collapsed === true ? { collapsed: true } : {}),
      ...(tag ? { color: tag } : {}),
      ...(pinned === true ? { pinned: true } : {}),
      ...(path ? { folder: path } : {}),
    });
  }
  return pinnedGroupsFirst(out);
}

/** The workspace's group id if that group exists, else undefined. */
export function resolveWorkspaceGroupId(raw: unknown, groupIds: ReadonlySet<string>): string | undefined {
  return isGroupId(raw) && groupIds.has(raw) ? raw : undefined;
}
