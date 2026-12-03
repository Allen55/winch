# Slice 06: Issue to agent inside a project

**Status:** blocked on slices 03 and 05 · **Branch:** `slice-06-issue-agent`

## Goal

From a project's issue list, one action creates an isolated worktree, starts
the project's default agent in it with the issue as context, and files the new
session under the project. This is the loop the owner runs most: issue → agent
→ PR.

## What already exists

- **Handoff** (`src/renderer/components/Git/HandoffPopover.tsx`,
  `src/main/git/handoff.ts`, `src/shared/gitHandoff.ts`):
  - sends an issue or PR to an existing agent pane, with an optional note;
  - has **"Start in a new worktree"** (`handoffStartWorktree`);
  - delivery is gated and typing-held;
  - work links track which agent took which issue (`findInProgress`,
    `findReusableLink`).
- **Issue drag:** issues drag as `application/x-wmux-issue` onto panes and
  workspace rows (`handoffDrag.ts`, `shared/issueRef.ts`).
- **Worktree tasks:** `workTaskSlice.ts`, the fan-out missions, the Worktrees
  tab, and cleanup (`openWorktaskCleanup`).
- **Project defaults and folder:** slice 03.

## Requirements

1. The issue detail header and the issue row menu gain **"Start agent in
   project"** when the issue's repo is a project's repo (slice 05's
   `projectRepo`). It:
   - creates a worktree through the existing `handoffStartWorktree` path;
   - opens a new session there, running the project's default agent (slice 03);
   - delivers the issue reference through the existing gated delivery;
   - files the session under the project.
2. The new session is named `#<n> <issue title>` (truncated to the workspace
   name limit).
3. An issue already in progress (`findInProgress`) offers "Go to session"
   instead of starting a second one.
4. Dropping an issue on a **project header** does the same as Requirement 1.

## Out of scope

- Auto-opening a PR when the agent finishes.
- Choosing among several agents in the popover (the project default is used;
  the existing "Send to agent…" remains for picking).
- Any change to delivery gating or the work-link format.

## Design notes

- Reuse the existing main-process code. The renderer change is mostly
  composing existing actions plus the project filing step.
- If the handoff bridge needs a new field (e.g. the startup command), make it
  optional so older main processes ignore it. The daemon protocol does not
  change.
- Read DESIGN.md › Git (handoff) and amend for the project entry points.

## Files likely touched

- `Git/HandoffPopover.tsx`
- `Git/IssueSection.tsx`
- `Git/useDetail.tsx`
- `Git/handoffDrag.ts`
- `WorkspaceGroupSection.tsx` (drop target)
- `src/main/git/handoff.ts` (only if a field is needed)
- `en.ts`, `pl.ts`, `ko.ts`, `zh.ts`
- `DESIGN.md`

## Acceptance criteria

- [ ] From an issue in a project's repo, "Start agent in project" ends with a
      new session in a new worktree, running the default agent, filed under
      the project, and with the issue delivered.
- [ ] Doing it twice for the same issue goes to the existing session.
- [ ] Dropping an issue on a project header does the same.
- [ ] Without a default agent the action asks which command to run (reuse
      `loadLastAgentCmd`) instead of failing.
- [ ] Worktree cleanup still finds and removes these worktrees.

## Tests to add

- Renderer tests for the composed action with a stubbed handoff bridge
  (success, in-progress, no default agent, `gh` not signed in).
- A drop test on the project header.
- Main tests only if `handoff.ts` changes.

## Risks and caps

- Each start adds a session. Respect the 200-session daemon cap: if
  `addWorkspace` or `pty.create` refuses, surface the refusal and leave no
  half-made worktree (or name it for cleanup).
- Hot files: `WorkspaceGroupSection.tsx`, `en.ts`.

## Open questions

- None yet; slices 03 and 05 may raise some.
