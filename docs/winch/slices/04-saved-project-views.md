# Slice 04: Saved project views

**Status:** needs decision (see Open questions) · **Branch:** `slice-04-project-views`

## Goal

One click puts the screen into a known arrangement for a project: one session
in focus, the project's agents side by side, or an overview of everything that
needs attention. Arrangements are saved per project and restored on relaunch.

## What already exists

- **Pane layout templates** (inside one workspace):
  - `saveLayoutTemplate`, `applyLayoutTemplate` and `snapToLayoutTemplate` in
    `uiSlice.ts`;
  - `LayoutTemplate` and `BUILTIN_TEMPLATES` in `src/shared/types.ts`.
- **Multiview** (several workspaces in one grid):
  - `multiviewIds` and `multiviewSavedGroups` in `uiSlice.ts`;
  - `toggleMultiviewWorkspace`, `clearMultiview` and
    `focusMultiviewDirection`;
  - the grid render gate is in `AppLayout.tsx`.

  A workspace is in one multiview group at a time. Groups are persisted.
- The **Fleet** rail page (`src/renderer/components/FleetView/`): every agent
  across workspaces, sorted by attention.
- The **attention order** (`useGlanceBoardOrder.ts`): the sidebar's sort by
  status.

## Requirements (draft; confirm under Open questions)

1. Three built-in views per project:
   - **Focus:** the project's most urgent session alone on screen, other
     projects folded in the sidebar.
   - **Multi-agent:** the project's agent sessions in a multiview grid. It
     uses the existing multiview, capped at the grid's own limit; the rest
     are listed in a toast.
   - **Overview:** the Fleet page filtered to the project.
2. **Save current view…:** stores the current multiview members, active
   session, and the open/folded state of projects as a named view on the
   active project.
3. Views are listed in the project header menu and in the Ctrl+K palette
   (slice 02, if merged).
4. Persisted with the session and normalized on load: a view naming a closed
   session drops that member and never fails.

## Out of scope

- Window positions, multiple windows, monitor layouts.
- Changing pane trees inside a workspace (that is layout templates; reuse,
  don't duplicate).
- Raising the multiview or WebGL limits.

## Design notes

- Data: `WorkspaceGroup.views?: ProjectView[]`, where a view is
  `{ id, name, kind: 'focus' | 'multi' | 'overview' | 'custom', members?, activeId?, folded? }`.
  Normalizer in `shared/workspaceGroups.ts`.
- The Overview view needs a project filter on Fleet. Check whether
  `FleetView` already filters by workspace set; if so, pass the project's
  workspace ids.
- Applying a view must go through existing actions (`setActiveWorkspace`,
  the multiview actions, `setWorkspaceGroupCollapsed`), not raw state
  writes.

## Files likely touched

- `shared/workspaceGroups.ts`
- `workspaceGroupSlice.ts`
- `uiSlice.ts` (multiview, read mostly)
- `WorkspaceGroupSection.tsx` (menu)
- `FleetView/*`
- `en.ts`, `pl.ts`, `ko.ts`, `zh.ts`
- `DESIGN.md`

## Acceptance criteria

- [ ] Each built-in view does what Requirement 1 says, on a project with 5
      sessions, 2 needing the user.
- [ ] A saved custom view restores members, active session and fold state
      after relaunch.
- [ ] Closing a session that a view names drops it from the view on next
      load; nothing crashes.
- [ ] More agents than the grid limit: the grid fills to the limit and a
      toast names the rest.
- [ ] WebGL context count never exceeds 15 (the existing pool handles it;
      verify it is not bypassed).

## Tests to add

- Normalizer tests for `views`.
- Slice tests: apply each kind; save, then round trip; stale members.
- A DOM test: the header menu lists views; picking one changes `multiviewIds`.

## Risks and caps

- WebGL (15) and the multiview grid limit bound the Multi-agent view. Do not
  raise them; flag it if they block.
- Multiview has subtle hand-off rules (`handOffBeforeLeavingGrid`). Read its
  tests before touching it.

## Open questions (owner)

1. Are Focus, Multi-agent and Overview the right three, and do they mean
   what Requirement 1 says?
2. Should views belong to a project, or be global ("my morning setup" across
   projects)?
3. Should Multi-agent include plain shells, or agent sessions only?
