# Slice 02: Project-aware Ctrl+K palette

**Status:** done, merged in [#8](https://github.com/Allen55/winch/pull/8) (not yet checked in a running app, see #5)

## Goal

With 30 or more sessions, Ctrl+K finds any session by project, name, branch
or agent in a few keystrokes. Projects themselves are jump targets.

## What already exists

- `src/renderer/components/Palette/CommandPalette.tsx` (about 1000 lines):
  - bound to Ctrl+K (`commandPalette` in `src/shared/keymap.ts`);
  - item categories `workspace | surface | command | recent`
    (`PaletteItem.tsx`);
  - a local `fuzzyScore` over the item **label only**.
- Workspace items show `ws.name` only; nothing about project, branch or
  agent.
- Branch and agent per workspace come from `workspace.metadata` (git branch)
  and the fleet selectors (`src/renderer/stores/selectors/fleet.ts`,
  `selectFleetPanes`: agent name and status per pane).

## Requirements

1. Each session item matches on its name **and** its project name, branch
   and agent names. The label stays the session name; a muted second line
   shows `project · branch · agent`.
2. A new **project** item kind: picking it expands the project if collapsed,
   scrolls the sidebar to it, and selects its first session (or does nothing
   but expand when it is empty).
3. **Scoped search:** typing `@` followed by a project name restricts results
   to that project's sessions (e.g. `@winch tests`).
4. **Ranking:** status first, then match score. Sessions that need the user
   rank above others at an equal match score, using the same
   attention classes the sidebar uses (`selectWorkspaceAttentionClasses`).
5. Each session item shows the session's status mark (`StatusMarkView`).
6. Performance: building and scoring 200 sessions stays under one frame.
   Memoize; do not re-run fleet selectors per keystroke.

## Out of scope

- A new palette component, or a second shortcut. Extend this one.
- Searching terminal output (wmux has a separate search, `searchSlice.ts`).
- Changing how commands are listed.

## Design notes

- Extend `PaletteItemData` with optional `keywords?: string[]`, `meta?: string`
  and `status?: AgentStatus`. Make `fuzzyScore` score the label first, then
  keywords at a lower weight. Move the scoring into a pure module
  (`Palette/paletteSearch.ts`) so it can be unit-tested.
- Add `'project'` to `PaletteCategory`. The `@` parsing lives in the same
  pure module.
- DESIGN.md has palette rules. Read them and amend for the meta line and
  project rows.

## Files likely touched

- `CommandPalette.tsx`
- `PaletteItem.tsx`
- new `Palette/paletteSearch.ts`
- `en.ts`, `pl.ts`, `ko.ts`, `zh.ts`
- `DESIGN.md`

## Acceptance criteria

- [ ] Typing a branch name finds the session on that branch.
- [ ] Typing `codex` finds every session running Codex.
- [ ] `@client-a` lists only client-a's sessions; `@client-a infra` narrows
      further.
- [ ] Picking a project item expands it and selects its first session.
- [ ] With equal matches, a needs-you session is listed first.
- [ ] No visible lag with 200 seeded sessions.

## Tests to add

- `paletteSearch` unit tests: label vs keyword weight, `@` scope parsing (a
  project name with spaces, unknown project, empty scope), ranking by status.
- A palette DOM test with seeded projects (copy the stub pattern in
  `Sidebar.workspaceGroups.dynamic.test.tsx`).
- A perf test: 200 sessions scored in under 16 ms in Node (generous bound,
  avoid flakiness).

## Risks and caps

- No caps involved.
- `CommandPalette.tsx` is a hot file. Do not run in parallel with any other
  slice that edits it.

## Open questions

- None yet.
