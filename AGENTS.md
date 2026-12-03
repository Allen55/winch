# AGENTS.md: instructions for coding agents working on Winch

This file is for every coding agent working in this repository: Codex, Cursor,
Gemini CLI, Claude Code and others. Claude Code reads `CLAUDE.md`; the rules
below repeat it so other agents follow the same ones. If the two ever disagree,
`CLAUDE.md` wins, and you should flag the mismatch in your PR.

## What Winch is

Winch is a fork of [wmux](https://github.com/openwong2kim/wmux) (MIT): an
Electron + React + xterm.js + node-pty terminal multiplexer with a background
daemon that owns the terminals. Winch's goal is to make it **project-centric**
for someone running 30 or more AI CLI sessions (Claude Code, Codex, Grok,
Cursor, Antigravity, PowerShell) at once.

- Start with `README.md`, then `docs/winch/ROADMAP.md`.
- Each roadmap slice has a spec in `docs/winch/slices/`. **Work only from a
  spec**, and only on a slice the roadmap marks `ready`.

## The one lesson from slice 1: explore before you build

wmux is large and already ships much of what the roadmap asks for (sidebar
groups, a Ctrl+K palette, layout templates, a GitHub page, issue-to-agent
handoff with worktrees). Slice 1 turned out to be "extend wmux's workspace
groups", not "build a project tree". Before writing code:

1. Search for the existing feature: `grep -rn` the concept, its likely
   store field, its i18n key (`src/renderer/i18n/locales/en.ts`) and its
   DESIGN.md section.
2. Extend what exists. Do not build a parallel system.
3. If the spec is wrong about what exists, stop and say so in your PR or to
   the owner instead of working around it.

## Hard rules

- **English only** in every repo artifact: commits, code comments, docs,
  CHANGELOG fragments, PR titles and bodies. Leave existing Korean comments
  alone; just don't add new ones.
- **DESIGN.md is binding** for any visual or UI decision (frame and sheet, rail
  pages, titlebar, the one-boundary rule, theme tokens). Colour carries state
  only; the documented exceptions are listed there. A UI change that is not
  in DESIGN.md needs an amendment plus a row in its Decisions Log, and owner
  approval.
- **Never bump the version.** `package.json` stays at the last release. Do
  not prefix PR titles with a version.
- **Do not edit `CHANGELOG.md`.** Add one fragment, `changelog.d/<pr-number>.md`,
  with Keep a Changelog headings (see `changelog.d/README.md`).
- **Never start a release, tag or publish.** Releases are an explicit owner
  action (see `CLAUDE.md`).
- **Keep these caps** unless a spec says otherwise: 20 panes per workspace
  (`src/renderer/stores/slices/paneLimits.ts`), 200 daemon sessions
  (`src/daemon/config.ts`), 15 WebGL contexts
  (`src/renderer/terminal/webglContextPool.ts`), `MAX_MIRRORS = 6`
  (`src/renderer/components/Remote/RemoteWorkspaceView.tsx`). If one blocks
  your slice, flag it; do not change it.
- **No new dependencies** without owner approval.
- **Keep MIT headers and LICENSE notices.** Never add Mochi assets (see
  `ASSETS-LICENSE.md`).
- **Daemon protocol stays backward compatible** unless the spec says
  otherwise.
- Do not commit secrets, `.env` files or local settings.

## Repo map (the parts the roadmap touches)

| Area | Where |
|---|---|
| Renderer store (zustand + immer, one slice per concern) | `src/renderer/stores/index.ts`, `src/renderer/stores/slices/*` |
| Workspaces, session load (`loadSession`) | `src/renderer/stores/slices/workspaceSlice.ts` |
| Projects (= workspace groups) | `src/shared/workspaceGroups.ts`, `src/renderer/stores/slices/workspaceGroupSlice.ts` |
| Session save (`buildSessionData`) | `src/renderer/components/Layout/AppLayout.tsx` |
| Persisted session shape | `SessionData` in `src/shared/types.ts` |
| Sidebar | `src/renderer/components/Sidebar/` (`Sidebar.tsx`, `WorkspaceItem.tsx`, `WorkspaceGroupSection.tsx`, `UnsortedSection.tsx`, `workspaceGroupRows.ts`) |
| Agent and attention state | `src/renderer/stores/selectors/fleet.ts` (`selectWorkspaceAttentionClasses`) |
| Command palette (Ctrl+K) | `src/renderer/components/Palette/CommandPalette.tsx`, `src/shared/keymap.ts` |
| Layout templates | `saveLayoutTemplate` / `applyLayoutTemplate` in `uiSlice.ts`, `LayoutTemplate` in `shared/types.ts` |
| Multiview (several workspaces on screen) | `multiviewIds`, `multiviewSavedGroups` in `uiSlice.ts` |
| GitHub page (issues, PRs, checks, worktrees) | `src/renderer/components/Git/`, `src/main/git/` |
| Issue-to-agent handoff | `src/renderer/components/Git/HandoffPopover.tsx`, `src/main/git/handoff.ts` |
| Daemon (owns PTYs) | `src/daemon/` (`DaemonSessionManager.ts`) |
| Strings | `src/renderer/i18n/locales/*.ts` (`en` is the fallback) |

## Conventions

- **State:** add fields and actions to the slice that owns the concept. Mark
  each field PERSISTED or TRANSIENT in a comment. Persisted fields go into
  `buildSessionData` and are **normalized on load**: `session.json` is
  user-editable and may come from an older or newer build. A normalizer drops
  what it can't use and never throws (see `normalizeWorkspaceGroups`).
- **New persisted fields are optional.** Then no version bump or migration
  step is needed, and old sessions load unchanged. Always add a test that
  loads a session saved before your change.
- **Pure logic in pure modules** (e.g. `workspaceGroupRows.ts`,
  `shared/workspaceGroups.ts`) so it can be unit-tested without a DOM.
- **i18n:** add every new key to `en.ts`. `pl.ts` must have every English key
  (`plLocaleCoverage.test.ts` enforces it); add `ko.ts` and `zh.ts` too. The
  other locales fall back to English.
- **Comments say why,** in full English sentences, matching the surrounding
  style.

## Tests and checks

```bash
npm ci                     # first time; installs and patches dependencies
npm run typecheck          # the repo's sliced tsc; must pass
npx vitest run <paths>     # the tests for what you touched
npm run test:parallel      # full unit + integration suite
npm run lint               # eslint
```

- **Test patterns to copy:**
  - Store slices: `src/renderer/stores/slices/__tests__/workspaceGroupSlice.test.ts`.
  - Pure modules: `src/shared/__tests__/workspaceGroups.project.test.ts`.
  - Sidebar DOM: `src/renderer/components/Sidebar/__tests__/Sidebar.workspaceGroups.dynamic.test.tsx`.
- **Known environment failures:** in a sandbox installed with
  `npm ci --ignore-scripts`, about 18 files fail on the base commit too
  (`*.os.test.ts`, xterm patch tests, node-pty). Before blaming your change,
  run a failing file on the base commit. Report both numbers in the PR.
- **Running the real app:** `.claude/skills/verify-wmux/SKILL.md` documents
  the `scripts/control-wmux.mjs` driver. It needs a packaged build.
- **UI screenshots without a build:** render the real component in headless
  Chromium with seeded store state and a stubbed `window.electronAPI` (see
  the "Test plan" of PR #2). Say in the PR that you did it this way.

## Workflow

1. Pick a slice from `docs/winch/ROADMAP.md` that is `ready` and has no
   owner. Set its owner (your agent name) and status `in progress` in the
   same first commit.
2. Branch from `main`: `slice-NN-<short-name>`.
3. Read the slice spec. If anything in it is wrong or unclear, write your
   correction or question into the spec under "Open questions" and stop
   before coding.
4. Work in small commits with conventional messages (`feat(scope): …`,
   `fix(…)`, `docs(…)`, `test(…)`).
5. Open a PR against `main` using `.github/PULL_REQUEST_TEMPLATE.md`. Include:
   - screenshots for UI changes;
   - test results, with any pre-existing failures named;
   - a "Deliberately not done" list.
6. Add `changelog.d/<pr-number>.md` once the PR number exists.
7. Update the slice's row in `ROADMAP.md` to `in review` with the PR link.

## Several agents at once

Slices list the files they touch. Two slices that touch the same hot file
must not run in parallel. The hot files are:

- `Sidebar.tsx`
- `WorkspaceGroupSection.tsx`
- `CommandPalette.tsx`
- `workspaceGroupSlice.ts`
- `uiSlice.ts`
- `en.ts`

`ROADMAP.md` has a "Can run in parallel with" column; respect it. If two PRs
still collide, the later one rebases; it never force-pushes someone else's
branch.
