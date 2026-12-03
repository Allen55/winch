# Winch

A project-centric terminal workspace for running dozens of AI coding agent sessions without losing track of them.

Winch is built for one problem: you have Claude Code, Codex, Gemini CLI and plain PowerShell sessions open across several projects, and the window list turns into a pile. Winch organizes your terminals around your projects instead of around your AI providers. You can name them, color them, group them, pin them and find them again, and they keep running when you close the window.

> **Status: early.** Winch is a fork of [wmux](https://github.com/openwong2kim/wmux). Today it behaves like wmux with the Mochi avatars replaced. The organization features below are the roadmap, not shipped yet.

## What it inherits from wmux

- Native Windows and macOS terminal multiplexer built on Electron, xterm.js and node-pty (ConPTY on Windows). No WSL required.
- A background daemon that owns the terminals, so closing the window does not stop your agents.
- Split panes, a Fleet view of every agent across every workspace, git worktree per task, MCP server, and a built-in browser.

wmux's own documentation covers these in depth: see the [upstream README](https://github.com/openwong2kim/wmux#readme).

## Roadmap

The detailed plan, cut into slices with specs that any coding agent can pick up, is in [docs/winch/ROADMAP.md](docs/winch/ROADMAP.md). Agents start with [AGENTS.md](AGENTS.md).

1. **Project tree.** A collapsible sidebar of projects, each with its own sessions, so 30 to 50 terminals stay readable.
2. **Session organization.** Rename without interrupting the process, per-session and per-project colors, pinning, reordering and drag between projects.
3. **Quick switching.** A Ctrl+K palette that searches sessions by name, project, branch or agent.
4. **Saved layouts.** Focus, multi-agent and overview arrangements you can restore.
5. **GitHub panel.** Issues, pull requests and CI for the current project through the `gh` CLI.
6. **Issue to agent.** Pick an issue, get an isolated worktree, and launch an agent with the issue as context.

## Build from source

Requires Node 18+ and npm 11+.

```bash
git clone https://github.com/Allen55/winch.git
cd winch
npm install
npm run start   # dev mode
npm test        # run tests
```

## Credit and license

Winch is a fork of [wmux](https://github.com/openwong2kim/wmux) by openwong2kim and keeps its history. Thank you to the wmux author and contributors.

The source code is [MIT](LICENSE). The original copyright notice is preserved, as the license requires. wmux's Mochi crew bot characters are not MIT-licensed and are not part of Winch: they were removed and replaced with original avatars. See [ASSETS-LICENSE.md](ASSETS-LICENSE.md).

Winch runs the agent CLIs you install and sign in to yourself. You are responsible for complying with your AI provider's Terms of Service.
