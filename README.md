# pele-diagrams

A Claude Code plugin that renders `mermaid` code blocks inline as SVGs using [Pele](https://pele.run).

- **Offline inline rendering**: Pele is vendored in `hooks/vendor/` (MIT, zero dependencies, no network requests) with automatic light/dark theming and links/images disabled.
- **Session diagram guidance**: Injects lightweight context at session start so Claude uses diagrams when useful and knows all 32 supported diagram types.
- **Automatic syntax recovery**: Checks Mermaid blocks at the end of a turn and returns parse errors to Claude for a single retry.

## Compatibility & requirements

- **Inline rendering**: Claude desktop app (Code tab) and VS Code extension. Terminal and mobile display raw Mermaid source; guidance and syntax checking work everywhere.
- **Node.js 18+** on `PATH`: required for the guidance and syntax-check hooks (rendering itself has no external dependencies).

## How it works

| Component | Hook | Behavior |
| --- | --- | --- |
| `hooks/register.ts` | `ui.render` (`AssistantMessage`) | Replaces closed, top-level `mermaid` blocks with inline SVGs (up to 128 KB). Blocks that are still streaming, nested inside another fence, or invalid remain as markdown. |
| `scripts/context.mjs` | `SessionStart` | Adds diagram guidance once at session start (and after `/clear` or compaction) so it stays in the prompt cache. |
| `scripts/check.mjs` | `Stop` | Parses `mermaid` blocks in the final reply. If any fail, sends Pele's line/column error back to Claude for one retry. |

## Configuration

| Option | Values | Default | Description |
| --- | --- | --- | --- |
| `guidance` | `tuned`, `full`, `compact`, `minimal`, `off` | `tuned` | Context injected at session start. Changes take effect on the next session. |
| `check` | `true`, `false` | `true` | Validate `mermaid` blocks at turn end and retry once on parse errors. |

### `guidance` levels

| Value | Tokens | Contents |
| --- | --- | --- |
| `tuned` | ~1,130 | When to use diagrams, all 32 type names, and minimal examples for the 8 less-common types. |
| `full` | ~2,960 | Usage guidelines, formatting rules, and examples for all 32 types. |
| `compact` | ~610 | Brief usage note and all 32 type names. |
| `minimal` | ~110 | Short note that `mermaid` blocks render inline. |
| `off` | 0 | No guidance injected. |

## Supported diagram types

Pele renders 32 Mermaid diagram types:

- **Core**: `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `erDiagram`, `classDiagram`, `swimlane-beta`, `treeView-beta`, `xychart`
- **Charts & planning**: `gantt`, `timeline`, `gitGraph`, `mindmap`, `pie`, `treemap-beta`, `sankey`, `quadrantChart`, `radar-beta`, `kanban`, `journey`, `venn-beta`
- **Architecture & specialized**: `architecture-beta`, `C4Context`, `block`, `packet`, `ishikawa-beta`, `railroad-ebnf-beta`, `eventmodeling`, `requirementDiagram`, `agentflow-beta`, `cynefin-beta`, `usecase-beta`, `wardley-beta`

## Development

```sh
claude plugin test .                 # UI rendering, fence splitting, and guidance examples
node --test scripts/hooks.test.mjs   # SessionStart and Stop hooks
```

- **Editing guidance**: Prompt text and type definitions live in `hooks/guidance.js`. Every example is rendered by the test suite.
- **Updating Pele**: Replace `hooks/vendor/pele.js` with `dist/pele.js` from the `pele` npm package and run the tests.
- **Guidance benchmarks**: See [ablation/README.md](ablation/README.md) for the evaluation harness and results behind the `tuned` default.
