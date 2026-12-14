# Guidance Benchmarks

Evaluation harness and recorded results comparing the `guidance` levels (`off`, `minimal`, `compact`, `tuned`, `full`) and `SessionStart` vs. per-turn placement.

## Guidance level comparison

Measured on `claude-opus-5-5` with default tools (~20k-token system prompt), 3 repeats per prompt, and `check` disabled so only first attempts are scored:

| Arm | Guidance tokens | Expected type drawn (`types`) | Parsed by name (`syntax`) | False positives (`negative`) | Mid-task diagrams (`midtask`) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `off` | 0 | — | — | 0 / 18 | 0 / 18 |
| `minimal` | 106 | 38 / 96 | 82 / 96 | 0 / 18 | 18 / 18 |
| `compact` | 610 | 67 / 96 | 87 / 96 | 0 / 18 | 18 / 18 |
| `triggers`* | 982 | 77 / 96 | — | 0 / 18 | 18 / 18 |
| `tuned` | 1,131 | 90 / 96 | 96 / 96 | 0 / 18 | 18 / 18 |
| `full` | 2,964 | 87 / 96 | 96 / 96 | 0 / 18 | 18 / 18 |

\*`triggers` (`compact` plus a trigger phrase for all 32 types) was removed after this comparison; its text is in git history up to commit `9bf6268`.

### Findings

- **`tuned` matches `full` at 38% of the token cost** (90/96 vs. 87/96 expected type; 96/96 syntax pass rate). Its 6 misses come from 2 prompts no arm hit (`kanban` sprint summary answered as a list; `architecture-beta` design answered as a flowchart), though both parse when requested by name.
- **Baseline behavior**: `off` produces no Mermaid blocks. `minimal` triggers diagrams, but roughly half default to flowcharts.
- **Per-type requirements**:
  - Most types only need to be named (`minimal` parsed 29/32 on `claude-fable-5-2` and 26/32 on `claude-opus-5-5`).
  - **2 types need a trigger phrase**: `treeView-beta` (otherwise falls back to ASCII trees, 0/3 → 3/3 on both models) and `ishikawa-beta` (otherwise falls back to flowcharts, 1/3 → 3/3 on Opus). Adding trigger phrases to all 32 types (`triggers`, +370 tokens over `compact`) moved only 2/96 runs on Fable and 10/96 on Opus.
  - **8 types need a syntax skeleton**: `swimlane-beta`, `agentflow-beta`, and `usecase-beta` (unknown from name alone); `eventmodeling`, `requirementDiagram`, and `railroad-ebnf-beta` (common syntax errors); and `cynefin-beta` and `venn-beta` (rarely selected unless shown). Prose syntax hints were unreliable (`agentflow-beta` failed 2/3 times from prose vs. 3/3 parsed from a skeleton).
- **Prompt-size sensitivity**: Shorter system prompts make `minimal` perform much better (3/3 on three prompts behind ~4.5k tokens vs. 1/3, 1/3, 0/3 behind ~16k tokens). Named conditions therefore use `--tools default` (~20k tokens) to match real sessions.

## Placement test (`SessionStart` vs. per-turn reminder)

`late.mjs` tests multi-turn conversations in `fixture/` on `claude-opus-5-5` across 6 target prompts, comparing `SessionStart` alone against adding a ~30-token `UserPromptSubmit` reminder (`../scripts/remind.mjs`).

| Target position | Context at target | `tuned`, no reminder | `tuned`, with reminder |
| --- | ---: | ---: | ---: |
| First turn | ~48k tokens | 18 / 18 | — |
| After 8 short questions | ~54k tokens | 18 / 18 | — |
| After 16 questions + three 600-line log reads | ~153k tokens | 12 / 12 | 10 / 12 |

`SessionStart` remains effective 19 turns and ~150k tokens into a session. Adding a per-turn reminder did not improve multi-turn rates (`compact`: 15/18 with and without; `full`: 18/18 with and without) and caused occasional unnecessary diagrams on filler turns. A reminder without `SessionStart` guidance dropped from 18/18 on turn 1 to 13/18 after 8 turns. Full scores are in `late-opus.json` (conversation logs are not committed).

## Running

```sh
node run.mjs [reps] [concurrency]          # resumable; writes runs/
node score.mjs [cond]                      # prints summary; writes results[-<cond>].json
COND=opus node late.mjs run [reps] [concurrency]
node late.mjs score [cond]
```

Environment variables:

- `COND`: condition from `runs.mjs` (`opus` or `fable`, using `--tools default`). If unset, `run.mjs` reproduces the first-pass setup.
- `GROUPS`, `ONLY`, `ARMS`: comma-separated filters. `late.mjs` also accepts `REMIND` (`off,on`) and `POS` (`first,late,far`).

When running from inside a Claude session, strip inherited `CLAUDE_CODE_*` variables:

```sh
env -i HOME="$HOME" PATH="$PATH" USER="$USER" TMPDIR="$TMPDIR" COND=opus node run.mjs 3 10
```

Each run executes headless `claude -p` with `--setting-sources ''` and `--strict-mcp-config` so only the guidance varies between arms. Empty replies are treated as failures and retried.

## Layout & methodology

| File | Description |
| --- | --- |
| `prompts.json` | Prompts organized by group (below) |
| `fixture/` | Sample order service used by code-reading prompts |
| `runs.jsonl` | Recorded runs and replies (one JSON object per line) |
| `runs.mjs` | Loads `runs.jsonl` merged with git-ignored `runs/` |
| `results.json`, `summary.txt` | First-pass scores |
| `results-opus.json`, `summary-opus.txt` | `opus` condition scores |
| `late-opus.json` | Placement test scores |

| Prompt group | Contents |
| --- | --- |
| `types` | 32 prompts (one per Pele type), none explicitly asking for a diagram |
| `syntax` | 32 prompts explicitly requesting each type by name |
| `negative` | Questions where a diagram would be noise |
| `midtask` | Diagram opportunities after reading `fixture/` |
| `positive`, `proportions`, `local` | Earlier first-pass prompts and follow-ups |

Scoring is purely mechanical: Mermaid blocks in the final message are parsed with Pele and checked against expected types (no LLM judge). Named-condition runs record a hash of the guidance text used.

## First-pass notes & limitations

- **First pass** (`claude-fable-5-2`, 618 runs across container and macOS environments): `off` produced 0 Mermaid blocks across 75 runs (~20% used ASCII art instead); no arm produced diagrams on `negative` prompts; on the 32 types, `compact` scored 78/96 and `triggers` 80/96 (`tuned` and 32-type `full` were not run on Fable).
- **Limitations**: 3 repeats per cell (1–2 run differences are noise), 2 models tested, single-turn outside `late.mjs`, and expected diagram types reflect one author's judgment (e.g., a flowchart where a sequence diagram was expected counts as a miss).
