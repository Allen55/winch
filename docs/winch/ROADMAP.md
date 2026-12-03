# Winch roadmap

The plan for making Winch project-centric, cut into slices that one agent can
deliver as one PR. Every agent reads [`AGENTS.md`](../../AGENTS.md) first.

**Status values:**

- `done`: merged.
- `in review`: PR open.
- `in progress`: an agent owns it.
- `ready`: spec is complete and unblocked.
- `blocked`: waiting on another slice.
- `needs decision`: the owner must answer the spec's open questions first.

To claim a slice, set the owner and `in progress` in your first commit. Only
claim `ready` slices.

| # | Slice | Spec | Status | Owner | Depends on | Can run in parallel with | Branch / PR |
|---|---|---|---|---|---|---|---|
| 01 | Project tree sidebar | [project-tree.md](project-tree.md) | in review | Claude Code | none | none | `project-tree-sidebar`, [#2](https://github.com/Allen55/winch/pull/2) |
| 02 | Project folders and defaults | [slices/02-project-folders-and-defaults.md](slices/02-project-folders-and-defaults.md) | blocked | none | 01 merged | 05 | `slice-02-project-defaults` |
| 03 | Project-aware Ctrl+K palette | [slices/03-project-aware-palette.md](slices/03-project-aware-palette.md) | blocked | none | 01 merged | 04, 05 | `slice-03-palette` |
| 04 | Saved project views | [slices/04-saved-project-views.md](slices/04-saved-project-views.md) | needs decision | none | 01 merged | 03, 05 | `slice-04-project-views` |
| 05 | GitHub panel follows the project | [slices/05-github-panel-per-project.md](slices/05-github-panel-per-project.md) | blocked | none | 01 merged; 02 for the folder fallback | 02, 03, 04 | `slice-05-git-per-project` |
| 06 | Issue to agent inside a project | [slices/06-issue-to-project-agent.md](slices/06-issue-to-project-agent.md) | blocked | none | 02, 05 | 03, 04 | `slice-06-issue-agent` |
| 07 | Hardening and polish | [slices/07-hardening-and-polish.md](slices/07-hardening-and-polish.md) | blocked | none | 01 merged | any, task by task | `slice-07-<task>` |

"Blocked on 01 merged" turns into `ready` as soon as [#2](https://github.com/Allen55/winch/pull/2)
merges: whoever merges it updates this table.

## Why the order

wmux already ships most of what the README roadmap promised: a Ctrl+K palette,
layout templates and multiview groups, a GitHub page with issues, PRs, checks
and worktrees, and issue-to-agent handoff with "Start in a new worktree". So
the Winch work is not building those features. It is **making each of them
understand projects**:

1. **01** creates the project.
2. **02** gives the project a folder and defaults, so it can start sessions on
   its own.
3. **03** and **04** make finding and arranging sessions project-aware.
4. **05** and **06** tie GitHub work to the project's repo.
5. **07** collects the follow-ups each slice leaves behind.

## Mapping to the README roadmap

| README item | Already in wmux | Winch slices |
|---|---|---|
| 1. Project tree | Sidebar workspace groups | 01 |
| 2. Session organization | Rename, color tags, pin, drag reorder (rows) | 01 (project color, pin, drag); 07 (pin inside a project) |
| 3. Quick switching (Ctrl+K) | `CommandPalette.tsx`: workspaces, tabs, commands, fuzzy match | 03 |
| 4. Saved layouts | Per-workspace pane templates; multiview saved groups | 04 |
| 5. GitHub panel | Git page: issues, PRs, checks, worktrees through `gh` | 05 |
| 6. Issue to agent | Git handoff: send an issue to an agent, optional new worktree | 06 |

## Out of scope for now

- Lifting `MAX_MIRRORS = 6`, which the owner listed as "later". It is task
  07-E and stays unclaimable until the owner says go.
- Any change to the daemon caps (200 sessions) or the WebGL pool (15).
- Cloud sync of projects between computers.
