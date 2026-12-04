# Winch roadmap

This is a planning document, not a release promise. A feature is "shipped" here only when merged into `main`; a release and a real-app check are separate milestones. Keep this file current when a slice changes scope or lands.

## Goal

Make 30–50 concurrent AI CLI and shell sessions understandable across projects without disrupting the daemon that owns their processes. Organize **workspace rows**, the unit shown in wmux's sidebar. Per-pane organization is a separate design question.

## Current state

- **Merged into `main`: project tree, slice 1** ([PR #2](https://github.com/Allen55/winch/pull/2), [design plan](docs/winch/project-tree.md)). Existing workspace groups are Projects. Project color, pin, order, folder and collapse state persist; Unsorted holds ungrouped workspace rows. Existing row rename, status signals and menu-based moves remain, and the project header adds drag filing and status roll-up.
- **Not yet verified in a packaged app:** pointer drag and drop, folder selection and relaunch persistence. PR screenshots used the real Sidebar component with seeded state in headless Chromium, not a packaged build.
- **Compatibility:** no daemon or protocol change. Older wmux session files load; an older build may drop the added project metadata when it saves.
- **Existing limits remain:** 20 panes per local workspace, 200 daemon sessions, 15 WebGL contexts, 200 projects/workspace groups. Remote mirror view separately caps displayed panes at six.

## Read this before planning anything: wmux already has most of it

wmux already ships a version of almost every later item. **The Winch work is making those features understand projects, not building them again.** Check the existing code first; a PR that adds a second palette, Git panel or layout system will be sent back.

| Roadmap item | Already in wmux | Where |
|---|---|---|
| Quick switching | A Ctrl+K command palette (workspaces, tabs, commands, fuzzy match on the name only) | `src/renderer/components/Palette/CommandPalette.tsx`, `commandPalette` in `src/shared/keymap.ts` |
| Saved layouts | Per-workspace pane layout templates; saved multiview grids of several workspaces | `saveLayoutTemplate` / `applyLayoutTemplate` and `multiviewSavedGroups` in `uiSlice.ts` |
| GitHub panel | A Git rail page: issues, pull requests with checks and reviews, worktrees, all through `gh` | `src/renderer/components/Git/`, `src/main/git/` |
| Issue to worktree to agent | Sending an issue or PR to an agent pane, with "Start in a new worktree" and tracked work links | `Git/HandoffPopover.tsx`, `src/main/git/handoff.ts` |
| Project folders | A per-workspace profile (startup cwd, command, env) and per-folder `wmux.json` project configs | `WorkspaceProfile` in `shared/types.ts`, `projectConfigSlice.ts` |

## Slices

Each slice has a spec in [`docs/winch/slices/`](docs/winch/slices/) with the existing code it extends, requirements, out of scope, files likely touched, acceptance checks and tests. **Work only from a spec, and only on a slice marked `ready`.**

**Status values:**

- `done`: merged.
- `in review`: PR open.
- `in progress`: an agent owns it.
- `ready`: spec is complete and unblocked.
- `blocked`: waiting on another slice.
- `needs decision`: the owner must answer the spec's open questions.

| # | Slice | Spec | Status | Owner | Depends on | Can run in parallel with |
|---|---|---|---|---|---|---|
| 01 | Project tree sidebar | [project-tree.md](docs/winch/project-tree.md) | done ([#2](https://github.com/Allen55/winch/pull/2)) | Claude Code | none | none |
| 01-V | Validate slice 1 in a running app | [07-B](docs/winch/slices/07-hardening-and-polish.md#07-b-real-app-verification-of-slice-01) | ready (needs a Windows build) | none | none | anything |
| 02 | Project-aware Ctrl+K palette (quick switching) | [02](docs/winch/slices/02-project-aware-palette.md) | done ([#8](https://github.com/Allen55/winch/pull/8)) | Claude Code | none | 04, 05 |
| 03 | Project folders and defaults | [03](docs/winch/slices/03-project-folders-and-defaults.md) | needs decision | none | none | 05 |
| 04 | Saved project views | [04](docs/winch/slices/04-saved-project-views.md) | needs decision | none | none | 02, 05 |
| 05 | GitHub panel follows the project | [05](docs/winch/slices/05-github-panel-per-project.md) | done ([#10](https://github.com/Allen55/winch/pull/10)) | Claude Code | 03 for the folder fallback (works without it) | 02, 03, 04 |
| 06 | Issue to agent inside a project | [06](docs/winch/slices/06-issue-to-project-agent.md) | blocked | none | 03, 05 | 02, 04 |
| 07 | Hardening and polish (small tasks) | [07](docs/winch/slices/07-hardening-and-polish.md) | ready, task by task | none | none | any |

### Next: validate slice 1 in a running app

Run a Windows build from the merged source:

1. Create and rename a project; set color, pin and folder.
2. Drag projects and workspace rows, and move a row to Unsorted.
3. Close and reopen the window, and confirm sessions and settings return.
4. Check light and dark themes, and the keyboard and menu paths.

Record bugs as separate issues or focused PRs.

## How to take a slice

1. Read `README.md`, `AGENTS.md`, `CLAUDE.md`, `DESIGN.md` for UI work, and the slice spec.
2. Check the spec's "What already exists" against the current code. If the spec is wrong or an open question blocks you, write it under the spec's "Open questions" and stop.
3. Claim it: set the owner and `in progress` in this table in your first commit, on a branch named as the spec says.
4. Keep the PR to that one slice. A roadmap item is not authorization to build every later item in the same PR.
5. When the PR is open, set the row to `in review` with the link; the person who merges sets it to `done`.

Cross-agent handoff, per-pane filing, nested projects, raising the caps and changing the terminal architecture are not committed milestones.
