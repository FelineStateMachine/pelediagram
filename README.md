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
| `guidance` | `full`, `tuned`, `compact`, `minimal`, `off` | `full` |
| `check` | `true`, `false` | `true` |

| `guidance` | What Claude is told | Tokens |
| --- | --- | --- |
| `full` | when a diagram belongs and when it does not, a worked skeleton for every one of the 32 types Pele draws, and how to write one that reads well | about 2,960 |
| `tuned` | when a diagram belongs, the name of every type, and a skeleton only for the 8 types that are written wrongly or avoided without one | about 1,130 |
| `compact` | when a diagram belongs and the name of every type | about 610 |
| `minimal` | only that mermaid blocks render inline | about 110 |
| `off` | nothing | 0 |

In the ablation `tuned` drew the expected type as often as `full` (90 and 87
of 96 runs across the 32 types, on claude-opus-5-5) for 38% of the tokens.
`triggers` is also accepted; it exists only for the ablation.

An option that is not set uses its default. The hooks read options from the
`CLAUDE_PLUGIN_OPTION_*` variables Claude Code sets, not from
`${user_config.*}` arguments, because an argument naming an unset option
fails the whole hook.

## Cost

The guidance is fixed text, given once at the start of the conversation, so it
is part of the cached prefix of every later request. It is not repeated: in
the ablation it still worked 19 turns and 150,000 tokens later, and a
per-turn reminder added nothing. A changed `guidance` option takes effect at
the next session start.

## Changing the guidance

`hooks/guidance.js` holds it. `CORE`, `MORE` and `EXTRA` are the rows: a type,
the shape of content it is for, and the smallest source that draws one. `full`
shows every row; `tuned` shows a row's phrase or skeleton only if the type is
in `BY_TRIGGER` or `BY_SKELETON`. The tests render every skeleton, so a row
that stops parsing fails them.

## Tests

    claude plugin test .                 # the mod: splitting, drawing, skeletons
    node --test scripts/hooks.test.mjs   # the two command hooks

## Ablation

`ablation/` holds the harness, every reply and the scores behind the numbers
above: the guidance settings compared type by type on two models, which
types need a skeleton, and whether SessionStart is the right place for the
text. See `ablation/README.md`.

## Updating Pele

Replace `hooks/vendor/pele.js` with `dist/pele.js` from the `pele` npm package
and run the tests.
