# Slice 05: GitHub panel follows the project

**Status:** in review ([#10](https://github.com/Allen55/winch/pull/10), Claude Code) · **Branch:** `slice-05-git-per-project`

## Goal

The Git page shows the issues, pull requests and CI of the project the user is
working in, and the project header tells at a glance whether its PRs are
green.

## What already exists

- The **Git rail page** (`src/renderer/components/Git/GitPage.tsx`, about 30
  files):
  - Issues, Pull requests (with checks and review), and Worktrees tabs;
  - everything is read through the `gh` CLI (`src/main/git/`).
- **Which repo it shows:**
  - `useActiveRepo.ts` follows the **active pane's cwd**;
  - `RepoSwitcher.tsx` picks another repo of the open workspaces, or All
    repos;
  - caches live in `repoCache.ts`.
- **Repo grouping:** `repoGroups.ts`, `FlatRepoList.tsx`.
- **Auth gating:** `ghAuthGate.ts`, `GhConnectPage.tsx`.

## Requirements

1. The repo switcher gains a **"This project"** choice. With it, the page
   follows the active project's repo:
   - the repo of the project's folder (slice 03), else the repo most of the
     project's sessions are in;
   - the choice is remembered like the existing choices.
2. A project whose sessions span several repos shows them as a group in All
   repos, labelled with the project name.
3. **Project header badge:** when the project's repo has open PRs authored by
   the user, the header shows the worst CI state among them (failing ✕,
   pending ring, passing nothing). Reuse `PrChecks.tsx`'s state mapping;
   never a new colour (DESIGN.md colour grammar).
4. Polling stays as it is: no extra `gh` calls while the window is hidden, and
   the badge uses the same cache as the page.

## Out of scope

- Write actions beyond what the Git page already has.
- GitHub Enterprise or other hosts beyond what `gh` already supports there.
- A new panel. This is the existing Git page, scoped.

## Design notes

- Pure helper `projectRepo(project, workspaces, repoOf)` deciding the repo,
  unit-tested.
- The header badge reads from the Git caches. If no cache entry exists it
  shows nothing; it never triggers a fetch on its own.
- Read DESIGN.md › Git before touching the page.

## Files likely touched

- `Git/RepoSwitcher.tsx`
- `Git/useActiveRepo.ts`
- `Git/repoGroups.ts`
- `Git/gitPageState.ts`
- `WorkspaceGroupSection.tsx` (badge)
- `en.ts`, `pl.ts`, `ko.ts`, `zh.ts`
- `DESIGN.md`

## Acceptance criteria

- [ ] With "This project" chosen, switching to a session of another project
      switches the Git page to that project's repo.
- [ ] A project with sessions in two repos appears as one labelled group in
      All repos.
- [ ] A failing check on the user's PR shows the ✕ on the project header; a
      fixed one clears it on the next poll.
- [ ] No `gh` call happens while the window is hidden (existing tests keep
      passing).
- [ ] Without `gh` signed in, nothing on the sidebar changes.

## Tests to add

- `projectRepo` unit tests (folder repo, majority, tie, no repo).
- `repoGroups` tests with projects.
- A header badge DOM test with seeded cache entries.

## Risks and caps

- `gh` rate limits: no new polling loops.
- `WorkspaceGroupSection.tsx` is shared with slices 02 and 04. Coordinate.

## Open questions

- Should the badge count PRs by anyone in the repo, or only the user's?
  (The draft says only the user's.)
