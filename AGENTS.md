# Winch agent guidance

Winch is Allen55's MIT-licensed fork of wmux. Read `README.md` for the product's current state and `ROADMAP.md` for planned slices. The project tree design and migration are in `docs/winch/project-tree.md`.

## Repository rules

- Follow `CLAUDE.md` for existing repository decisions, including English for all repository artifacts, no version bump or `CHANGELOG.md` edit in feature PRs, and the changelog fragment convention. Those rules apply regardless of which coding agent you use.
- Read `DESIGN.md` before visual or UI changes. Extend the existing sidebar and store patterns; do not add another project/session registry.
- Preserve the original MIT notices and `LICENSE`. Do not restore the separately licensed Mochi assets.
- Keep the daemon protocol and saved-session compatibility unless the task explicitly calls for a migration. Explain persistence and downgrade effects when changing stored data.
- Do not casually change the current caps: 20 panes per workspace, 200 daemon sessions, 15 WebGL contexts, 200 projects, or the six-pane remote mirror view. Investigate the relevant path first.
- Do not add dependencies without the owner's approval.

## Map of the first slice

`src/shared/workspaceGroups.ts` owns the project data shape and normalization. `src/renderer/stores/slices/workspaceGroupSlice.ts` owns project actions. `src/renderer/components/Sidebar/` renders project and session rows. `AppLayout.tsx` saves session data; `workspaceSlice.ts` loads it. Existing Fleet selectors supply attention state. “Session” in the project tree means a workspace row, potentially containing multiple panes.

## Working and checking

Use a focused branch and PR for a bounded change. Inspect current behavior before editing; distinguish source-merged work from a packaged-app release. For code changes, run focused tests and `npm run typecheck`; run broader suites when the affected surface warrants them. `CONTRIBUTING.md` documents native prerequisites and test lanes. Report what ran, what failed, and whether a failure reproduces on the base branch. Do not describe seeded screenshots as a manual app check.

Before finishing, update the relevant docs when behavior or scope changes. Follow `changelog.d/README.md` for user-facing PR entries.
