# Ablation: does the guidance change what Claude draws?

The arms are values of the plugin's `guidance` option: `off`, `minimal` (one
sentence: mermaid blocks render inline), `compact` (when a diagram belongs and
the bare name of every type Pele draws), `triggers` (compact with a phrase
beside each name saying what it is for; an arm for this ablation only) and
`full` (worked skeletons, the type table, writing rules). The parse check is
off in every arm, so first attempts are measured.

`prompts.json` holds the prompts in groups. A prompt's `arms` field says which
arms it runs in. No prompt outside `syntax` asks for a diagram.

| Group | What it holds |
| --- | --- |
| `positive` | a clear diagram opportunity with an expected type |
| `midtask` | the same, after reading the small repo in `fixture/` |
| `negative` | questions where a diagram would be noise |
| `proportions` | a follow-up on the one positive prompt that drew nothing |
| `syntax` | "Draw X as a `type` diagram", once per type, to see which types parse when only the name is known |
| `local` | four first-pass prompts run again on the Mac, so their arms share one place |
| `types` | one prompt per type Pele draws (32), run behind a prompt the size of a real session's |

    node run.mjs 3 6     # 3 repeats, 6 at a time; resumable; writes runs/
    node score.mjs       # prints the summary, writes results.json

`runs.jsonl` is the record kept with the repo, one run per line. `run.mjs`
skips any run already in it and writes new ones to `runs/` (ignored by git);
`score.mjs` reads both and folds the new ones into `runs.jsonl`. `runs.mjs`
holds that loading for the two of them.

Scoring is mechanical: each reply's mermaid blocks are parsed with Pele and
their types read off. No model judges anything. Only the final message of
each run is scored.

## Where the runs came from

Each run is a headless `claude -p` with no user settings, CLAUDE.md, installed
plugins or MCP servers (`--setting-sources "" --strict-mcp-config`), so the
plugin's guidance is the only thing that differs between arms.

The first 225 runs (`positive`, `midtask`, `negative` without `compact`) were
made in a cloud container, where the prompt ahead of the guidance was about
16,000 tokens. Everything else was made on a Mac, started from a clean
environment. There the prompt is about 4,500 tokens with no tools, and about
20,000 for the `types` group, which runs with the default tools:

    env -i HOME="$HOME" PATH="$PATH" USER="$USER" TMPDIR="$TMPDIR" node run.mjs 3 6

Started from inside a Claude session instead, the child inherits that
session's `CLAUDE_CODE_*` variables, extra plugin directories among them.
Compare arms within one group, not across the two places: the less prompt
there is ahead of it, the more a short guidance does. `minimal` drew the
expected type on the timeline, class and bug-trace prompts 1, 1 and 0 times
of 3 in the cloud, and 3 of 3 on each in `local`.

## The proportions follow-up

In the first pass the bundle-size prompt (`p12-bundle`, "where should I cut
first?") drew nothing in any arm, which looked like the pie and treemap rows
not landing. Four more prompts, three repeats per arm, say otherwise:

| Prompt | off | minimal | full |
| --- | --- | --- | --- |
| `q00-bundle-cut`: the same prompt again, as a control | 0 of 3 | 0 of 3 | 0 of 3 |
| `q01-electricity-mix`: the model supplies the shares | 0 of 3 | 3 of 3, pie | 3 of 3, pie |
| `q02-ci-cache`: nested sizes to summarize | 0 of 3 | 3 of 3, pie twice and treemap once | 3 of 3, treemap |
| `q03-bundle-makeup`: the bundle numbers, "what does this tell us?" | 0 of 3 | 0 of 3 | 3 of 3, pie |

The control repeats the miss, so it is the prompt and not the place it ran.
Asked where to cut, the reply is advice ranked by payoff, and a chart would
only redraw five numbers the person typed. When the breakdown is the answer,
both arms chart it, and the full guidance adds the treemap for nested sizes
and the chart on `q03`.

## What the model can write from the name alone

`syntax`, 96 runs with `minimal`: 29 of 32 types parsed on all three tries.
For `swimlane-beta` and `agentflow-beta` the model said it did not know the
type and drew a flowchart; one sentence of syntax in `compact` fixed both, 3
of 3. `requirementDiagram` failed 3 of 3 on `type: test` inside an element
(quoted, it parses), and `eventmodeling` failed once on `scn` for a screen.

## Names against names with triggers

`types`, 192 runs: the expected type was drawn in 78 of 96 runs with
`compact` and 80 of 96 with `triggers`, for about 370 more tokens. The phrase
decided one type: a folder layout was an ASCII tree in a code fence 3 of 3
times with the name alone and a `treeView-beta` 3 of 3 with "a directory
layout" beside it. Neither arm drew `architecture-beta` or `usecase-beta`
(a flowchart each time) or a `kanban` (a list), and `eventmodeling` hit the
`scn` error in 4 of 6 runs.

Measured sizes, from the cached prompt: `minimal` about 90 tokens, `compact`
about 590, `triggers` about 960, `full` about 1,510.
