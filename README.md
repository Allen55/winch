# Winch

Winch is a project-centric terminal workspace for people running many AI coding agents and shells across several codebases. It is a fork of [wmux](https://github.com/openwong2kim/wmux), built on Electron, React, xterm.js and a background terminal daemon.

> **Early project.** The project tree is merged into source on `main`. It has not yet been checked in a packaged Winch window, and there is no Winch release described here.

## What works in source

- Create collapsible Projects in the sidebar and keep workspace sessions under them. Sessions without a project appear under Unsorted once a project exists.
- Rename projects, choose a project color, pin and reorder projects, and assign an optional folder. **New session here** starts a session in that folder and files it into the project.
- Rename workspace sessions and move them between projects through the menu or by dragging a row onto a project or Unsorted. Project headers summarize session attention.
- Persist project settings and membership across relaunch. Existing wmux workspace groups load as projects.
- Use wmux's existing daemon-owned terminals, split panes, Fleet view, worktrees, MCP server and built-in browser.

In the project tree, a “session” is a **workspace row**; individual panes are not assigned to projects. Pinned workspace rows still lead the entire sidebar. The remote workspace mirror still shows at most six panes (`MAX_MIRRORS = 6`); this is separate from local workspace and daemon limits.

## Planned

The next priority is quick switching across projects and sessions. Other ideas include automatic filing by project folder, project defaults, saved layouts, a GitHub issues/PR/CI panel, and issue-to-worktree-agent launch. Several of them extend features wmux already has (a Ctrl+K palette, a GitHub issues and PR page, issue-to-agent handoff), which the roadmap lists. These are proposals, not shipped features. See [ROADMAP.md](ROADMAP.md) for scope, order and acceptance criteria.

## Build from source

Follow [CONTRIBUTING.md](CONTRIBUTING.md) for platform setup and native prerequisites. It currently calls for Node.js 22+, npm 11 and a Rust toolchain.

```bash
git clone https://github.com/Allen55/winch.git
cd winch
npm install
npm run start
```

For a change, run the relevant focused tests and `npm run typecheck`. The repository also has `npm run test:parallel` and `npm run test:runtime`; the latter needs real OS and browser resources. The app's internal package and CLI identifiers still use `wmux` in places. Renaming those is separate work.

## Contributing and agent handoff

Read [AGENTS.md](AGENTS.md) for repository guidance and [docs/winch/project-tree.md](docs/winch/project-tree.md) for the first slice's data model and tradeoffs. Agent-specific entry points are [GEMINI.md](GEMINI.md) and [Cursor's project rule](.cursor/rules/winch.mdc). Use [ROADMAP.md](ROADMAP.md) to choose a bounded next slice.

## Credit and license

Winch retains the history of [wmux](https://github.com/openwong2kim/wmux) by openwong2kim and its contributors. The source is [MIT licensed](LICENSE); the original copyright notice remains. wmux's separately licensed Mochi characters were removed from Winch's current tree and replaced with original geometric avatars. See [ASSETS-LICENSE.md](ASSETS-LICENSE.md).

Winch runs agent CLIs that you install and sign in to yourself. You are responsible for following your providers' terms.
