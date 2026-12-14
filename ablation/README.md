# Ablation: how much guidance does it take?

The goal is the fewest tokens that get a model to use a diagram where one is
appropriate, with every type Pele draws within reach. This directory holds
the harness, the prompts, every reply, and the scores.

## Result

On `claude-opus-5-5`, behind a prompt the size of a real session's (about
20,000 tokens), three repeats per prompt:

| Arm | Guidance, tokens | Expected type drawn, 32 types | Parses when asked for by name | Negatives with a diagram | Mid-task with a diagram |
| --- | --- | --- | --- | --- | --- |
| `off` | 0 | not run | not run | 0 of 18 | 0 of 18 |
| `minimal` | 106 | 38 of 96 | 82 of 96 | 0 of 18 | 18 of 18 |
| `compact` | 610 | 67 of 96 | 87 of 96 | 0 of 18 | 18 of 18 |
| `triggers` | 982 | 77 of 96 | not run | 0 of 18 | 18 of 18 |
| `tuned` | 1,131 | 90 of 96 | 96 of 96 | 0 of 18 | 18 of 18 |
| `full` | 2,964 | 87 of 96 | 96 of 96 | 0 of 18 | 18 of 18 |

`tuned` does what `full` does for 38% of the tokens. All six of its misses are
two prompts that no arm answers with the expected type: a sprint summary that
comes back as a list, not a `kanban`, and a system design that comes back as a
flowchart, not an `architecture-beta`. Both types parse when asked for by name.

Without any guidance the model never draws a mermaid block. One sentence is
enough to get a diagram, but then about half of them are flowcharts.

## The arms

Each is a value of the plugin's `guidance` option, and the text is in
`../hooks/guidance.js`. The exception is `triggers`: it was a setting only
for this comparison and has since been removed, so its runs are on record but
`run.mjs` no longer makes new ones. Its text is in the history of
`guidance.js`, up to commit 9bf6268.

| Arm | What Claude is told |
| --- | --- |
| `off` | nothing |
| `minimal` | one sentence: mermaid blocks in a reply are drawn inline |
| `compact` | that, when a diagram belongs, and the bare name of all 32 types |
| `triggers` | `compact` with a phrase beside each name saying what it is for (removed after this comparison) |
| `tuned` | `compact`, with a phrase for the 2 types that need one and a worked skeleton for the 8 that need one |
| `full` | when and when not, a phrase and a worked skeleton for all 32 types, and writing rules |

The parse check is off in every arm, so first attempts are measured.

## What each type needs

From the `syntax` group (the type is asked for by name) and the `types` group
(it is not), on both models:

- **Most types need only their name.** With `minimal`, Fable wrote 29 of 32
  correctly on all three tries, and Opus 26.
- **Two lose to a habit unless the name comes with its trigger.** A folder
  layout is an ASCII tree in a code fence until `treeView-beta` is listed as
  "a directory layout" (0 of 3 to 3 of 3, both models). A list of causes is a
  flowchart until `ishikawa-beta` has its phrase (Opus, 1 of 3 to 3 of 3).
- **Eight need a skeleton.** `swimlane-beta`, `agentflow-beta` and
  `usecase-beta` are not known from the name: asked for one, the model says so
  and draws a flowchart, or guesses and fails to parse. `eventmodeling`,
  `requirementDiagram` and `railroad-ebnf-beta` are known but written with one
  detail wrong (an invented `scn` keyword, an unquoted `REQ-1`, rules without
  `;`). `cynefin-beta` and `venn-beta` are not reached for until shown.
- **A sentence of syntax is not a skeleton.** Told that an agentflow node "may
  end in `@{ shape: input }`", Opus put a space before the `@` and failed to
  parse 2 of 3 times. Shown a skeleton, it parsed 3 of 3.

Trigger phrases for every type (`triggers`) cost 370 tokens over `compact` and
moved 2 of 96 runs on Fable. On Opus they moved 10, nearly all in the types
listed above.

## Where the guidance goes

`late.mjs` asks whether the guidance, given once at SessionStart, still works
far from the start, and whether a one-line reminder beside each user message
(`../scripts/remind.mjs`, about 30 tokens a turn) helps. Each run is a whole
conversation in `fixture/`, on Opus, over six target prompts.

| Target comes | Tokens of context at the target | `tuned`, no reminder | `tuned`, with reminder |
| --- | --- | --- | --- |
| first | 48,000 | 18 of 18 with a diagram | not run |
| after 8 short questions | 54,000 | 18 of 18 | not run |
| after 16 questions and three 600-line log reads | 153,000 | 12 of 12 | 10 of 12 |

SessionStart is the right place: nineteen turns and 150,000 tokens later the
target still gets its diagram. The reminder raised the rate in no arm once
there were turns in between (`compact` 15 of 18 with and without, `full` 18 of
18 with and without), and with it on a few more of the short questions got a
diagram they did not need. A reminder with no SessionStart guidance at all
drew 18 of 18 first and 13 of 18 after eight questions, so the text at the
start is what does the work. `late-opus.json` has every cell. The
conversations themselves are not kept in the repo.

## How much prompt is in front matters

The less prompt there is ahead of the guidance, the more a short guidance does.
On three first-pass prompts `minimal` drew the expected type 1, 1 and 0 times
of 3 behind the cloud container's 16,000 tokens, and 3 of 3 on each behind
4,500. The conditions below use the default tools for that reason: about
20,000 tokens, as a real session has before any MCP server or skill is added.

## Running it

    node run.mjs [reps] [concurrency]     # resumable; writes runs/
    node score.mjs [cond]                 # prints the summary, writes results.json or results-<cond>.json
    COND=opus node late.mjs run [reps] [concurrency]
    node late.mjs score [cond]

`COND` picks a condition from `runs.mjs`: `opus` or `fable`, each that model
with the default tools. Without it, `run.mjs` reproduces the first pass: the
CLI's default model and each prompt's own tools and arms. `GROUPS`, `ONLY` and
`ARMS` narrow a run.

Start it from a clean environment. Inside a Claude session the child inherits
that session's `CLAUDE_CODE_*` variables, extra plugin directories among them:

    env -i HOME="$HOME" PATH="$PATH" USER="$USER" TMPDIR="$TMPDIR" COND=opus node run.mjs 3 10

Every run is a headless `claude -p` with no user settings, CLAUDE.md, installed
plugins or MCP servers, so the guidance is the only thing that differs between
arms. A reply that comes back empty counts as a failed run and is run again.

## Files

| File | What it is |
| --- | --- |
| `prompts.json` | the prompts, in groups (below) |
| `fixture/` | a small order service for the prompts that read code first |
| `runs.jsonl` | every run on record, one per line, with its reply |
| `results.json`, `summary.txt` | scores for the first pass |
| `results-opus.json`, `summary-opus.txt` | scores for the `opus` condition |
| `late-opus.json` | scores for the placement test |
| `runs.mjs` | loads `runs.jsonl` and anything newer in `runs/` (ignored by git) |

| Group | What it holds |
| --- | --- |
| `types` | one prompt per type Pele draws (32); none asks for a diagram |
| `syntax` | "Draw X as a `type` diagram", once per type |
| `negative` | questions where a diagram would be noise |
| `midtask` | a diagram opportunity after reading `fixture/` |
| `positive` | first pass: a clear opportunity with an expected type |
| `proportions`, `local` | first-pass follow-ups (below) |

Scoring is mechanical. Each reply's mermaid blocks are parsed with Pele and
their types read off; "expected type drawn" means a block of the expected type
that parsed. No model judges anything, and only the final message is scored.
Runs under a condition record a hash of the guidance text they were given.

## The first pass

618 runs on `claude-fable-5-2` without a condition. 225 came from a cloud
container (`positive`, `midtask`, and `negative` in `off`, `minimal`, `full`)
with the first version of `full`, which named 23 types. The rest were made on
a Mac. What they showed:

- With `off`, no mermaid block in 75 runs; about a fifth of the replies that
  had a diagram opportunity used ASCII art or arrows instead.
- No arm drew a diagram on a negative prompt.
- The one positive prompt that drew nothing, a bundle-size breakdown asking
  "where should I cut first?", is the prompt and not the guidance
  (`proportions`): asked that, the reply is advice ranked by payoff. Asked
  what the same numbers show, `full` charts them 3 of 3. On Opus, `full`
  answers the original with a quadrant chart of effort against payoff 3 of 3,
  and `tuned` with no chart.
- On the 32 types, Fable drew the expected one in 78 of 96 runs with `compact`
  and 80 with `triggers`. `tuned` and the 32-type `full` have not been run on
  Fable.

## Limits

Three repeats per cell, so a difference of one or two runs is noise. Two
models. Single-turn runs outside `late.mjs`. The expected type is one
person's judgment: a flowchart for a bug trace is counted as a miss where a
sequence diagram was expected, and it is not a worse answer.
