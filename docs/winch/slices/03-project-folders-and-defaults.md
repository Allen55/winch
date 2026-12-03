# Slice 03: Project folders and defaults

**Status:** needs decision (see Open questions) · **Branch:** `slice-03-project-defaults`

## Goal

A project knows where it lives and how its sessions start. Opening a new
session from a project starts the right agent in the project folder, and a
session started inside a project folder lands in that project without being
dragged there.

## What already exists

- `WorkspaceGroup.folder` (slice 01, `src/shared/workspaceGroups.ts`), set from
  the project header menu. Today it is used only by "New session here".
- `WorkspaceProfile` (`src/shared/types.ts`) holds per-workspace `env`,
  `defaultPaneCommand` and `startupCwd`. `addWorkspace(name, profile)` in
  `workspaceSlice.ts` applies a profile to a new workspace.
- The workspace profile dialog: `src/renderer/components/Sidebar/WorkspaceProfileModal.tsx`.
- The agent launch commands the app already knows:
  - `src/renderer/components/AgentToolbar/fanoutAgentCmd.ts` (`loadLastAgentCmd`);
  - the custom agent names in `src/daemon/customAgentNames.ts`.
- `wmux.json` project config (`projectConfigSlice.ts`,
  `src/shared/wmuxProjectConfig.ts`): per-folder layouts and commands, with a
  trust prompt. **Read it before designing.** A project folder that has a
  `wmux.json` should probably offer its layout. Confirm this with the owner
  under Open questions.

## Requirements

1. A project can store a **default profile**: an optional startup command (the
   agent to run, such as `claude`, `codex`, `gemini` or `pwsh`) and optional
   env. Editing it reuses the workspace profile dialog's fields.
2. "New session here" applies the project's default profile, and the project
   folder as `startupCwd` (folder wins over a profile cwd).
3. **Auto-file:**
   - A new workspace whose startup cwd is inside a project's folder is
     filed into that project when it is created.
   - With several matching projects, the deepest folder wins.
   - It is a setting, on by default.
   - A workspace the user moved by hand is never moved again automatically.
4. A project header menu item **"Open folder"** opens the folder in the
   system file manager. Reuse the existing "Open with" plumbing
   (`WorkspaceItem.tsx`).
5. A project with a folder that no longer exists shows its folder path
   struck-through in the tooltip and "Set folder…" in the menu. It never
   fails the load.

## Out of scope

- Moving existing workspaces into projects by cwd (only new ones).
- Per-project themes or keybindings.
- Running anything on folder change (no watchers).

## Design notes

- Data: `WorkspaceGroup.profile?: WorkspaceProfile`, normalized with the
  existing `normalizeWorkspaceProfile` (drop secret keys on save, like
  workspaces do).
- Folder matching is a pure function in `src/shared/workspaceGroups.ts`:
  `projectForCwd(groups, cwd, platform)`. On Windows it is case-insensitive
  and treats `\` and `/` alike; elsewhere it is case-sensitive; it compares
  path segments, never string prefixes (`C:\src\win` must not match
  `C:\src\winch`).
- Auto-file needs to know which workspaces the user filed by hand. Add a
  TRANSIENT or PERSISTED marker; state your choice in the PR.
- New setting: follow how `src/renderer/settings/` registers one. Add it to
  DESIGN.md › Settings if it shows in the Settings page.

## Files likely touched

- `src/shared/workspaceGroups.ts`
- `workspaceGroupSlice.ts`
- `workspaceSlice.ts` (`addWorkspace` hook point)
- `WorkspaceGroupSection.tsx`
- `WorkspaceProfileModal.tsx` (reuse, or a project variant)
- settings files
- `en.ts`, `pl.ts`, `ko.ts`, `zh.ts`
- `DESIGN.md`

## Acceptance criteria

- [ ] "New session here" on a project with default command `codex` and a
      folder starts `codex` in that folder, filed into the project.
- [ ] `cd`-free creation: Browse Folder… on a path inside a project folder
      files the new workspace into that project.
- [ ] The deepest project folder wins; sibling-prefix paths do not match.
- [ ] Turning the setting off stops auto-filing.
- [ ] A hand-moved workspace is never moved by auto-file.
- [ ] Old sessions (no `profile` on groups) load unchanged.
- [ ] No secret env values are written to `session.json`.

## Tests to add

- `projectForCwd`: Windows and POSIX paths, case, separators, deepest
  match, the prefix trap, a missing folder.
- Slice tests: the default profile is applied; auto-file on `addWorkspace`;
  setting off; hand-moved rows; a save/load round trip with secret keys
  dropped.
- A DOM test: the menu shows "Open folder" only with a folder.

## Risks and caps

- No caps involved.
- Risk: Windows path edge cases (UNC paths, WSL `\\wsl$\` paths). Test them.

## Open questions

- Should a project folder's `wmux.json` layout be offered on "New session
  here"? (Owner to answer.)
- Is the default agent per project enough, or does the owner want several
  presets per project (e.g. "Claude", "Codex", "shell")?
