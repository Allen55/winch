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

## Explore before you build

wmux is large and already ships most of what the roadmap asks for: sidebar groups (now Projects), a Ctrl+K palette, layout templates, a GitHub page and issue-to-agent handoff with worktrees. `ROADMAP.md` lists where each lives. Slice 1 turned out to be "extend wmux's workspace groups", not "build a project tree". Before writing code:

1. Search for the existing feature: `grep -rn` the concept, its store field, its English string in `src/renderer/i18n/locales/en.ts`, and its `DESIGN.md` section.
2. Extend what exists. Do not build a parallel palette, panel, registry or store.
3. If the slice spec is wrong about what exists, write that under the spec's "Open questions" and stop.

## Specs and claiming work

Every slice has a spec in `docs/winch/slices/`. Work from the spec, on a slice `ROADMAP.md` marks `ready`, and follow "How to take a slice" there. Hot files that two parallel slices must not both edit:

- `Sidebar.tsx`
- `WorkspaceGroupSection.tsx`
- `CommandPalette.tsx`
- `workspaceGroupSlice.ts`
- `uiSlice.ts`
- `en.ts`

## Conventions in practice

- **State:** add fields and actions to the slice that owns the concept, and mark each field PERSISTED or TRANSIENT in a comment.
  - Persisted fields go into `buildSessionData` and are normalized on load. A normalizer drops what it can't use and never throws (see `normalizeWorkspaceGroups`).
  - New persisted fields are optional, so old sessions load unchanged. Add a test that loads a session saved before your change.
- **Pure logic in pure modules** (e.g. `Sidebar/workspaceGroupRows.ts`, `shared/workspaceGroups.ts`), so it is unit-tested without a DOM.
- **i18n:** add every new key to `en.ts`. `pl.ts` must have every English key (`plLocaleCoverage.test.ts` enforces it), and slice 1 also kept `ko.ts` and `zh.ts` complete. Other locales fall back to English.
- **Test patterns to copy:**
  - Store slices: `src/renderer/stores/slices/__tests__/workspaceGroupSlice.test.ts`.
  - Pure modules: `src/shared/__tests__/workspaceGroups.project.test.ts`.
  - DOM, with seeded store state and a stubbed `window.electronAPI`: `src/renderer/components/Sidebar/__tests__/Sidebar.workspaceGroups.dynamic.test.tsx`.

## Commands and known failures

```bash
npm run typecheck          # sliced tsc over every program; must pass
npx vitest run <paths>     # focused tests
npm run test:parallel      # unit + integration
npm run lint
```

- **Sandbox failures:** in a sandbox installed with `npm ci --ignore-scripts`, 18 test files (49 tests) fail on the base commit too:
  - `*.os.test.ts` integration tests;
  - the xterm patch tests (`patch-package` did not run);
  - node-pty.

  Report a failure as yours only if it does not reproduce on the base commit.
- **Runtime suite:** `npm run test:runtime` needs real Chrome and network access.
- **Driving the real app:** `.claude/skills/verify-wmux/SKILL.md` documents the `scripts/control-wmux.mjs` driver; it needs a packaged build.
