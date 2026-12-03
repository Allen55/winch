# GEMINI.md

Gemini CLI: the instructions for every coding agent in this repository are in
[`AGENTS.md`](AGENTS.md). Read it in full before doing anything. Then read
`docs/winch/ROADMAP.md` and the spec of the slice you are working on in
`docs/winch/slices/`.

The rules most often broken, repeated here:

- All repo artifacts are English.
- Never bump the version, never edit `CHANGELOG.md` (add
  `changelog.d/<pr>.md`), never release.
- `DESIGN.md` is binding for UI changes.
- Do not change the pane, session, WebGL or mirror caps.
- No new dependencies without the owner's approval.
- Explore what wmux already has before building anything new.

To have Gemini CLI load `AGENTS.md` directly as well, add this to
`.gemini/settings.json`:

```json
{ "context": { "fileName": ["AGENTS.md", "GEMINI.md"] } }
```
