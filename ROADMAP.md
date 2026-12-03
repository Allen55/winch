# Winch roadmap

This is a planning document, not a release promise. A feature is “shipped” here only when merged into `main`; a release and a real-app check are separate milestones. Keep this file current when a slice changes scope or lands.

## Goal

Make 30–50 concurrent AI CLI and shell sessions understandable across projects without disrupting the daemon that owns their processes. Organize **workspace rows**, the unit shown in wmux's sidebar. Per-pane organization is a separate design question.

## Current state

- **Merged into `main`: project tree, slice 1** ([PR #2](https://github.com/Allen55/winch/pull/2), [design plan](docs/winch/project-tree.md)). Existing workspace groups are Projects. Project color, pin, order, folder and collapse state persist; Unsorted holds ungrouped workspace rows. Existing row rename, status signals and menu-based moves remain, and the project header adds drag filing and status roll-up.
- **Not yet verified in a packaged app:** pointer drag and drop, folder selection and relaunch persistence. PR screenshots used the real Sidebar component with seeded state in headless Chromium, not a packaged build.
- **Compatibility:** no daemon or protocol change. Older wmux session files load; an older build may drop the added project metadata when it saves.
- **Existing limits remain:** 20 panes per local workspace, 200 daemon sessions, 15 WebGL contexts, 200 projects/workspace groups. Remote mirror view separately caps displayed panes at six.

## Next: validate slice 1 in a running app

Run a Windows build from the merged source. Create and rename a project; set color, pin and folder; drag projects and workspace rows; move a row to Unsorted; close and reopen the window; confirm sessions and settings return. Check light and dark themes and keyboard/menu paths. Record bugs as separate issues or focused PRs.

## Proposed slice 2: quick switching

A Ctrl+K palette for finding and activating projects and workspace sessions, with branch and agent labels where reliable metadata already exists. Search should remain usable with at least 40 workspace rows. Reuse existing store selectors and activation actions; do not create a second session registry.

**Acceptance:** open the palette from anywhere, type a partial name, see unambiguous project and session context, activate a result, and navigate by keyboard. Cover empty, duplicate-name and missing-metadata cases. Add focused tests for ranking and activation, then check it in the app. Write a short implementation plan before code.

## Later candidates

1. **Automatic project filing and defaults.** File a new workspace by project folder when the match is unambiguous. Consider a default agent or command for “New session here.” Define behavior for nested or overlapping folders before coding.
2. **Saved layouts.** Restore useful focus and overview arrangements without reviving every hidden terminal view. Specify what is saved, what survives a restart and how layouts behave when sessions disappear.
3. **GitHub panel.** Show issues, PRs and CI for the active project's repository. Define authentication, refresh and error handling; prefer the existing `gh` workflow only after verifying it fits this codebase.
4. **Issue to worktree to agent.** Start from a selected issue, make an isolated worktree and launch an agent with explicit context. Specify cleanup and failed-launch recovery.
5. **Scale and polish.** Profile 30–50 sessions in a real app before changing caps. Revisit the six-pane remote mirror, translation coverage, project status density and the default red project dot with measured UX feedback.

Cross-agent handoff, per-pane filing, nested projects and changing the terminal architecture are not committed milestones.

## How to take a slice

Read `README.md`, `AGENTS.md`, `CLAUDE.md`, `DESIGN.md` for UI work, and the relevant existing code and tests. Keep changes bounded, preserve upstream compatibility where practical, and document migrations for persisted state. A roadmap item is not authorization to build every later item in the same PR.
