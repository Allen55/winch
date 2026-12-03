# Slice 07: Hardening and polish

**Status:** blocked on slice 01 merging · **Branch:** `slice-07-<task>` (one PR per task)

Small, independent tasks left over from earlier slices. Claim them one at a
time by adding your name next to the task here.

## Tasks

### 07-A: Translate project strings

- **Owner:** none.
- The 19 locales other than en, ko, pl and zh fall back to English for the
  project strings and still say "group" for the older `sidebar.groups.*`
  keys.
- Translate every `sidebar.groups.*` key in each locale to "project" wording.
- **Acceptance:** each locale file has every `sidebar.groups.*` key from
  `en.ts`, and all i18n tests pass.

### 07-B: Real-app verification of slice 01

- **Owner:** none.
- Build and package the app, then use
  `.claude/skills/verify-wmux/SKILL.md` (`scripts/control-wmux.mjs`) to drive:
  - creating a project;
  - color, pin and folder;
  - dragging a session onto a project header and onto Unsorted;
  - dragging a project header to reorder;
  - relaunching and checking that everything is restored.
- Attach the evidence and report one verdict in the skill's format.
- Fix anything found in a separate PR.

### 07-C: Pin a session inside its project

- **Owner:** none.
- **Needs an owner decision first.**
- Today a pinned session leads the whole list ("pinned wins") and is never
  drawn inside its project. The option is to pin within the project instead.
- Write the proposal under Open questions before coding.

### 07-D: Keyboard path for moving projects

- **Owner:** none.
- Dragging is mouse-only. Add **Move up** and **Move down** to the project
  header menu (and Alt+↑/↓ on a focused header, if DESIGN.md allows it),
  using `reorderWorkspaceGroup`.

### 07-E: Lift `MAX_MIRRORS = 6` (not claimable yet)

- `src/renderer/components/Remote/RemoteWorkspaceView.tsx`.
- The owner listed this as "later". Do not start until the owner moves it to
  `ready` in `ROADMAP.md`.

### 07-F: Header density

- **Owner:** none.
- A project header with a needs-you count next to its session count reads
  "○ 1 3".
- Propose a clearer arrangement (e.g. hide the session count while a status
  count shows) as a DESIGN.md amendment with a mockup, for owner approval.

## Open questions

- 07-C: the owner's choice between "pinned wins" and "pin within project".
