# pele-diagrams

Draws the ```mermaid blocks in Claude's replies as diagrams, inline, and makes
diagrams part of how Claude answers rather than something it has to remember
to reach for. Rendering is done by [Pele](https://pele.run), vendored in
`hooks/vendor/` (MIT, no dependencies, no network).

Three hooks, one at each point a diagram passes through. None is a skill or an
MCP tool, so there is nothing for the model to overlook:

| Hook | Kind | What it does |
| --- | --- | --- |
| `SessionStart` | command hook, `scripts/context.mjs` | Gives Claude the guidance as context at the start of the conversation, and again after `/clear` or a compaction: when a diagram earns its place, which type fits which shape of content, how to write one that reads well. |
| `ui.render` on `AssistantMessage` | mod, `hooks/register.ts` | Replaces each closed, top-level mermaid block that parses with its SVG. Prose around it is drawn as before. |
| `Stop` | command hook, `scripts/check.mjs` | Parses every mermaid block in the reply that ended the turn. One that fails sends Pele's error (line, column, offending line) back to Claude, which gets one more go. |

The guidance and the check are command hooks rather than mod hooks on purpose:
in a session an organization manages, and in cloud sessions, a mod a person
installs has its `prompt.compose` and `classic.Stop` hooks passed over, while
plugin command hooks still run.

## Requirements

`node` on the PATH (18 or later), for the two command hooks. Drawing needs nothing.

## Where diagrams draw

The Claude desktop app's Code tab and the VS Code extension. The terminal and
the mobile app have no SVG element, so they keep the source; the guidance and
the parse check work everywhere.

## Options

| Option | Values | Default |
| --- | --- | --- |
| `guidance` | `full`, `compact` (when a diagram belongs and the name of every type that draws, about 590 tokens), `minimal` (only that mermaid blocks render inline), `off` | `full` |
| `check` | `true`, `false` | `true` |

## Cost

The guidance is fixed text of about 1,500 tokens, given once at the start of
the conversation, so it is part of the cached prefix of every later request.
A changed `guidance` option takes effect at the next session start.

## Changing the guidance

`hooks/guidance.js` holds it: `CORE` rows are taught with a worked skeleton,
`MORE` rows by name. The tests render every skeleton, so a row that stops
parsing fails them.

## Tests

    claude plugin test .                 # the mod: splitting, drawing, skeletons
    node --test scripts/hooks.test.mjs   # the two command hooks

## Ablation

`ablation/` holds the harness and results that compare the `guidance` settings
prompt by prompt and type by type. See `ablation/README.md`. It also runs a
`triggers` setting, which exists only for that comparison.

## Updating Pele

Replace `hooks/vendor/pele.js` with `dist/pele.js` from the `pele` npm package
and run the tests.
