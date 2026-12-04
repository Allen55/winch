// ─── Sidebar workspace groups (#3069) ────────────────────────────────────────
//
// Pure: splits the main list's rows (already ordered, settled / snoozed rows
// already taken out) into the user's groups and the rows outside any group.
// Only places rows; the order inside each part is the input order, so the
// list's sort applies inside a group too.
//
//   - A row goes under the group its workspace names, if that group exists.
//   - A fan-out task nested under its owner goes wherever its owner goes, so
//     a task never leaves its owner's task group.
//   - A pinned row is never grouped: pinned wins (it leads the list), the same
//     rule as the Snoozed / Settled groups.
//   - Every group is returned, in the groups' order, empty ones included; the
//     caller decides whether an empty group is drawn.

import type { WorkspaceGroup } from '../../../shared/workspaceGroups';
import type { FleetAttentionClass } from '../../stores/selectors/fleet';

export interface WorkspaceGroupRows<T> {
  /** Pinned rows outside any group: they lead the list, above the groups. */
  pinned: T[];
  /** The groups, in their own order, each with its rows. */
  groups: { group: WorkspaceGroup; rows: T[] }[];
  /** The remaining rows outside any group, below the groups. */
  rest: T[];
}

export function partitionWorkspaceGroups<T extends { id: string }>(
  rows: readonly T[],
  opts: {
    groups: readonly WorkspaceGroup[];
    /** The group id a workspace names, else undefined. */
    groupOf: (id: string) => string | undefined;
    pinned: ReadonlySet<string>;
    /** The owner a nested fan-out task renders under, else undefined (see Sidebar). */
    nestedOwnerOf?: (id: string) => string | undefined;
  },
): WorkspaceGroupRows<T> {
  const byGroup = new Map<string, T[]>(opts.groups.map((g) => [g.id, []]));
  const out: WorkspaceGroupRows<T> = { pinned: [], groups: [], rest: [] };
  for (const row of rows) {
    const owner = opts.nestedOwnerOf?.(row.id) ?? row.id;
    const isPinned = opts.pinned.has(owner);
    const groupId = isPinned ? undefined : opts.groupOf(owner);
    const bucket = groupId !== undefined ? byGroup.get(groupId) : undefined;
    if (bucket) bucket.push(row);
    else if (isPinned) out.pinned.push(row);
    else out.rest.push(row);
  }
  out.groups = opts.groups.map((group) => ({ group, rows: byGroup.get(group.id) ?? [] }));
  return out;
}

/**
 * The part of the list a top-level row is drawn in: the pinned rows, one
 * group, or the rest (see workspaceDropMovesRow).
 */
export function workspaceListPart(
  id: string,
  opts: { pinned: readonly string[]; groupOf: (id: string) => string | undefined; groups: readonly WorkspaceGroup[] },
): string {
  if (opts.pinned.includes(id)) return 'pinned';
  const groupId = opts.groupOf(id);
  return groupId !== undefined && opts.groups.some((g) => g.id === groupId) ? `group:${groupId}` : 'rest';
}

/**
 * Whether a drag-reorder from one part of the list onto a row of another
 * shows the row moving. Inside one part it does. A drop on a pinned row pins
 * the dragged one, and a pinned row dropped among the rest is unpinned there:
 * both are the pin's own drag rules, kept. Any other crossing (into or out of
 * a group) would only change the stored order while the row stays where its
 * group draws it, so the drop is not offered: filing is the menu's job.
 */
export function workspaceDropMovesRow(fromPart: string, toPart: string): boolean {
  if (fromPart === toPart) return true;
  if (toPart === 'pinned') return true;
  return fromPart === 'pinned' && toPart === 'rest';
}

// ─── Winch project tree (slice 1) ───────────────────────────────────────────

/**
 * A project header's status: the strongest mark among its sessions, the
 * pattern of DESIGN.md › Bots › Folders. Needs you (with how many) beats an
 * error, which beats running; anything else draws nothing. Shown open or
 * folded, so a folded project still says when something in it needs you.
 */
export function projectStatusRollup(classes: readonly FleetAttentionClass[]): {
  status: 'awaiting_input' | 'error' | 'running' | 'idle';
  needsYou: number;
} {
  let needsYou = 0;
  let error = false;
  let running = false;
  for (const cls of classes) {
    if (cls === 'needsYou') needsYou += 1;
    else if (cls === 'error') error = true;
    else if (cls === 'running') running = true;
  }
  const status = needsYou > 0 ? 'awaiting_input' : error ? 'error' : running ? 'running' : 'idle';
  return { status, needsYou };
}

/**
 * The worst CI state among a project's open pull requests (Winch slice 05):
 * the PR each session's branch has (`workspace.metadata.pr`, already read
 * and polled for the row's PR badge, so this costs no gh call). Failing
 * beats pending; passing, no checks, or no open PR is null (nothing drawn).
 * A merged or closed PR's checks are not the project's problem any more.
 */
export function projectPrChecks(
  prs: readonly ({ state: string; checks: 'passing' | 'pending' | 'failing' | null } | null | undefined)[],
): 'failing' | 'pending' | null {
  let pending = false;
  for (const pr of prs) {
    if (!pr || (pr.state !== 'open' && pr.state !== 'draft')) continue;
    if (pr.checks === 'failing') return 'failing';
    if (pr.checks === 'pending') pending = true;
  }
  return pending ? 'pending' : null;
}

/**
 * Dropping the dragged project header on another project's header: the move
 * to make, or null when it would change nothing. The dragged project takes
 * the target's place and its pin state, so dropping beside a pinned project
 * pins and beside an unpinned one unpins (the pinned-row drag rule).
 */
export function projectDropMove(
  groups: readonly WorkspaceGroup[],
  draggedId: string,
  targetId: string,
): { from: number; to: number; pin: boolean } | null {
  if (draggedId === targetId) return null;
  const from = groups.findIndex((g) => g.id === draggedId);
  const to = groups.findIndex((g) => g.id === targetId);
  if (from < 0 || to < 0) return null;
  return { from, to, pin: groups[to].pinned === true };
}

/**
 * Whether dropping a session row on a project (or on Unsorted: `targetId`
 * undefined) would file it somewhere new. A row already there is not offered
 * the drop, and a pinned row is never filed by a drop (pinned wins: it would
 * vanish from the pinned rows into a project it is not drawn in).
 */
export function sessionDropFiles(
  currentGroupId: string | undefined,
  targetId: string | undefined,
  pinned: boolean,
): boolean {
  if (pinned) return false;
  return currentGroupId !== targetId;
}
