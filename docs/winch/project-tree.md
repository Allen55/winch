# Project tree sidebar (slice 1): plan

Status: **approved 2026-12-03, implemented on `project-tree-sidebar`.**

Owner answers to the open questions: (1) the project color is the 8px dot,
and a new project is **red** by default; (2) pinned sessions keep today's
behavior (they lead the whole list); (3) branch `project-tree-sidebar`.

## What already exists

wmux already ships most of the skeleton:

| Requirement | Exists today | Where |
|---|---|---|
| Named, collapsible groups of workspaces | Yes: "workspace groups" (#3069, #3273) | `src/shared/workspaceGroups.ts`, `stores/slices/workspaceGroupSlice.ts`, `Sidebar/WorkspaceGroupSection.tsx`, `Sidebar/workspaceGroupRows.ts` |
| Rename a group, collapse it, delete it (its rows go back to the list) | Yes | same files |
| Move a workspace between groups | Yes, from the row menu ("Move to group") | `Sidebar/WorkspaceGroupSubmenu.tsx` |
| Persistence | Yes: `SessionData.workspaceGroups` plus `Workspace.groupId`, normalized on load | `AppLayout.tsx` `buildSessionData`, `workspaceSlice.ts` `loadSession` |
| Per-session status dot | Yes: running, needs you, error, done and usage-limit marks on each row | `WorkspaceItem.tsx`, `selectors/fleet.ts` `selectWorkspaceAttentionClasses`, `agentStatusIcon.ts` |
| Per-session rename | Yes | `renameWorkspace` |
| Pin to top | Workspace rows only (`sidebarPinnedIds`, `utils/sidebarLayout.ts` `movePinned`) | |
| Color | Workspace rows only (`shared/workspaceColors.ts`, 15 fixed hues) | |
| Folder path, group color, group pin, group drag-reorder, "Unsorted" header, status roll-up on a group header | **No** | |

The "fleet" concept (`FleetView`, `selectors/fleet.ts`) is a cross-workspace **view** of agent panes, not a grouping model. I will read its attention selectors and not extend the view.

**Decision: a Project *is* a workspace group, extended.** It is a layer above workspaces: it does not replace them. I keep the internal name `WorkspaceGroup` (renaming the type, slice and tests would churn about 15 files and every upstream merge), and change the user-facing word from "group" to "Project".

## Data model

"Session" in this slice means a **workspace row** in the sidebar. That is the unit wmux's sidebar lists, and in practice it is one agent or one shell plus its splits. Individual panes are not filed separately (see Not doing).

```ts
// src/shared/workspaceGroups.ts
export interface WorkspaceGroup {
  id: string;
  name: string;
  collapsed?: boolean;
  color?: WorkspaceColorId;   // NEW: reuses the workspace color set; absent = none
  pinned?: boolean;           // NEW: pinned projects lead the project list
  folder?: string;            // NEW: optional absolute path, max 1024 chars
}
```

- Membership stays on the workspace: `Workspace.groupId` (unchanged).
- Order is the array order of `workspaceGroups`. Pinned projects are always a prefix, which is the same invariant `pinnedFirst` keeps for pinned workspaces.
- "Unsorted" is not a stored group. It is the rows with no valid `groupId`, drawn under an "Unsorted" header **only when at least one project exists**. A user with no projects sees exactly today's list.
- New UI-only persisted flag: `SessionData.unsortedCollapsed?: boolean`.

### New store actions (workspaceGroupSlice)

- `setWorkspaceGroupColor(id, color | undefined)`
- `setWorkspaceGroupPinned(id, pinned)` moves the project to the end of the pinned prefix, or to the top of the unpinned part.
- `reorderWorkspaceGroup(fromIndex, toIndex, pin?)` follows `movePinned`'s rules: a drop beside a pinned project pins it, and a drop beside an unpinned one unpins it.
- `setWorkspaceGroupFolder(id, path | undefined)`
- `setUnsortedCollapsed(bool)`
- The existing `moveWorkspaceToGroup` is reused for drag-and-drop filing.

### Status roll-up on a project header

I would follow DESIGN.md › Bots › Folders, which already sets the pattern: the header carries the strongest mark of its rows, open or collapsed. That means the needs-you count (attention ring + count) if any row needs you, otherwise the running dot if any row is running, otherwise nothing. The mark is included in the header's accessible name. It is computed from `selectWorkspaceAttentionClasses` plus the agent status the row already reads, with no new signal. Each session row keeps its existing dot.

## Sidebar behavior

Order: pinned workspace rows → pinned projects → other projects → Unsorted → Snoozed / Settled → the rest of the sidebar (unchanged).

- **Project header** (extends `WorkspaceGroupSection`): chevron, optional color dot, name, count, and the roll-up mark. Its menu gains Pin to top / Unpin, Color ▸ (the 15 hues + None, the same swatches as the workspace row menu), Set folder… / Clear folder (the existing `pickFolder` IPC), and New session here (`addWorkspace`, then file it into the project and start it in the folder when one is set). The folder appears in the header tooltip.
- **Drag:** a project header drags to reorder projects. A workspace row dropped on a project header (or the project's body) is filed there. Dropped on the Unsorted header, it goes back to Unsorted. This copies the Bots-folder drop rules: `--hover-fill` drop mark, no drop offered when it would change nothing, and the menu stays the keyboard path. The row-to-row drag rules in `workspaceDropMovesRow` stay as they are.
- **"New group…" → "New project…"** in the row menu and the `+` menu.

## Persistence and migration

The format change is additive and needs no version bump:

```jsonc
// session.json
"workspaceGroups": [
  { "id": "grp-…", "name": "winch", "pinned": true, "color": "teal", "folder": "C:\\src\\winch" },
  { "id": "grp-…", "name": "client-a", "collapsed": true }
],
"unsortedCollapsed": false,
"workspaces": [ { "id": "…", "groupId": "grp-…", … } ]
```

- `normalizeWorkspaceGroups` keeps `color` only when it is a known id, `pinned` only when it is exactly `true`, and `folder` only when it is a non-empty string within 1024 characters. It then re-establishes the pinned-prefix order. Anything else is dropped without failing the load, as today.
- **Existing wmux users:** their groups load as projects unchanged, with no color, unpinned and no folder. Workspaces with no group land in Unsorted. A session with no `workspaceGroups` loads with no projects, so the sidebar looks as it does today.
- **Downgrade:** an older build reading a newer file keeps the groups and memberships but drops color, pin and folder the next time it saves (its normalizer rebuilds each entry). That is acceptable; I will note it in the changelog fragment.
- **No daemon or protocol change.** Grouping is renderer-only. Main writes session.json without inspecting these fields (verified: nothing in `src/main` or `src/daemon` reads `workspaceGroups`).

## Files to touch

- `src/shared/workspaceGroups.ts`: fields, normalizer, folder and color guards
- `src/shared/types.ts`: `SessionData.unsortedCollapsed`
- `src/renderer/stores/slices/workspaceGroupSlice.ts`: new actions
- `src/renderer/stores/slices/workspaceSlice.ts`: load `unsortedCollapsed`
- `src/renderer/components/Layout/AppLayout.tsx`: save `unsortedCollapsed`
- `src/renderer/components/Sidebar/WorkspaceGroupSection.tsx`: color dot, roll-up mark, menu items, drag source and target
- `src/renderer/components/Sidebar/Sidebar.tsx`: Unsorted header, wiring
- `src/renderer/components/Sidebar/workspaceGroupRows.ts`: roll-up helper, project drop rules (pure)
- `src/renderer/components/Sidebar/WorkspaceGroupSubmenu.tsx`: wording
- `src/renderer/i18n/locales/*.ts`: new keys. `en` is written in full; other locales get English until translated, if the loader falls back, which I will check
- `DESIGN.md`: amend Sidebar › Groups (see risk 1)
- Tests: `workspaceGroupSlice.test.ts`, `workspaceGroupRows.test.ts`, a new `workspaceGroups.normalize.test.ts`, and `Sidebar.workspaceGroups.dynamic.test.tsx` for Unsorted
- `changelog.d/<pr>.md`. No version bump and no CHANGELOG.md edit, per CLAUDE.md

## Caps

None blocks this slice. A project is a set of workspaces, so the 20-panes-per-workspace cap does not limit project size. 200 daemon sessions and 15 WebGL contexts are well above 30 to 50 agents with only the visible panes rendered. The existing `WORKSPACE_GROUPS_MAX = 200` caps projects; I keep it. No cap is changed.

## Risks and open questions (please answer)

1. **Color vs DESIGN.md's "colour carries state only."** Workspace color tags are already an implicit exception: the 2px left edge on rows. I propose the project color as an **8px filled dot before the project name** in the header, the same shape DESIGN.md already uses for "Computer use color". It never fills the header or rows. This needs your approval and a DESIGN.md decision-log entry. The alternative is to tint the 1px guide line under the project's rows.
2. **Pinned workspaces vs projects.** Today "pinned wins": a pinned workspace leads the whole list and is never drawn inside its group. I plan to keep that, so pinned sessions sit above all projects. The alternative is to pin within the project. Which do you want?
3. **Session = workspace row.** Moving a single pane between projects would mean moving it between workspaces (`moveSurface` exists, with its own refusal rules). I am leaving that out of slice 1.
4. **Upstream merge cost.** Every change extends existing upstream files rather than forking them, which keeps merges from wmux feasible. The user-facing rename from "group" to "project" diverges in i18n strings only.
5. **Branch.** I will implement on `project-tree-sidebar`, as you asked. This cloud session's default branch is `claude/practical-davinci-5hycmz`, which currently holds only this plan.

## Not doing in slice 1

The Ctrl+K palette, saved layouts, the GitHub panel, issue-to-worktree, `MAX_MIRRORS`, filing individual panes, auto-filing new workspaces by cwd under a project folder, per-project default agent or profile, nested projects, and projects shared across PCs or remote mirrors (shadow workspaces stay unfileable, as today).
