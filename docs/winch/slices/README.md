# Slice specs

One file per roadmap slice. Each spec has the same sections, so any agent can
pick one up cold:

- **Goal:** the user-visible outcome, in one paragraph.
- **What already exists:** wmux code this slice extends, with paths. Check it
  is still true before you start.
- **Requirements:** numbered; each one must be met.
- **Out of scope:** do not do these, even if they are easy.
- **Design notes:** data model, persistence, UI placement.
- **Files likely touched:** helps avoid collisions with parallel slices.
- **Acceptance criteria:** checkboxes the PR must tick.
- **Tests to add:** at least these.
- **Risks and caps.**
- **Open questions:** an agent writes its questions here and stops; the
  owner answers here.

Slice 01 predates this format; its plan is [`../project-tree.md`](../project-tree.md). The status table is in the root [`ROADMAP.md`](../../../ROADMAP.md).
