// The guidance Claude reads at the start of a session, distilled from the examples
// at https://pele.run/examples: one row per shape of content, with the diagram
// type that fits it and the smallest source that draws one.
//
// Every `source` here is rendered by the test file, so a row that stops
// parsing after a Pele update fails the tests instead of misleading the model.

/** @typedef {{ when: string, type: string, source: string }} Row */

/** The types most replies call for. `full` shows a worked skeleton for every row in CORE, MORE and EXTRA. */
/** @type {readonly Row[]} */
export const CORE = [
  {
    when: 'steps, branches, pipelines, dependencies',
    type: 'flowchart',
    source: [
      'flowchart LR',
      '  A[Request] --> B{Cached?}',
      '  B -- yes --> C([Return])',
      '  B -- no --> D[(Database)] --> C',
    ].join('\n'),
  },
  {
    when: 'who calls whom, in order (requests, protocols, auth)',
    type: 'sequenceDiagram',
    source: [
      'sequenceDiagram',
      '  Web->>API: POST /orders',
      '  API->>Bank: Authorize',
      '  Bank-->>API: Approved',
      '  API-->>Web: 201 Created',
    ].join('\n'),
  },
  {
    when: 'a lifecycle or status machine',
    type: 'stateDiagram-v2',
    source: [
      'stateDiagram-v2',
      '  [*] --> Draft',
      '  Draft --> Review : submit',
      '  Review --> Draft : rejected',
      '  Review --> [*] : approved',
    ].join('\n'),
  },
  {
    when: 'tables and how they relate',
    type: 'erDiagram',
    source: [
      'erDiagram',
      '  USER ||--o{ ORDER : places',
      '  ORDER {',
      '    string id PK',
      '    string userId FK',
      '  }',
    ].join('\n'),
  },
  {
    when: 'types, interfaces, inheritance',
    type: 'classDiagram',
    source: [
      'classDiagram',
      '  Animal <|-- Turtle',
      '  class Turtle {',
      '    +String shellColor',
      '    +swim()',
      '  }',
    ].join('\n'),
  },
  {
    when: 'a process handed between teams or roles',
    type: 'swimlane-beta',
    source: [
      'swimlane-beta LR',
      '  subgraph Customer',
      '    ask[Request]',
      '  end',
      '  subgraph Support',
      '    triage[Triage]',
      '  end',
      '  ask --> triage',
    ].join('\n'),
  },
  {
    when: 'a directory layout',
    type: 'treeView-beta',
    source: [
      'treeView-beta',
      '    src/',
      '        App.tsx ## main component',
      '        utils.ts',
      '    package.json',
    ].join('\n'),
  },
  {
    when: 'numbers across categories or time',
    type: 'xychart',
    source: [
      'xychart',
      '    title "Latency"',
      '    x-axis [mon, tue, wed]',
      '    y-axis "ms" 0 --> 300',
      '    bar [120, 240, 180]',
    ].join('\n'),
  },
]

/** The rest of what the first version of the guidance named. */
/** @type {readonly Row[]} */
export const MORE = [
  { when: 'a schedule with durations', type: 'gantt', source: 'gantt\n  dateFormat YYYY-MM-DD\n  section Build\n  API :a1, 2026-01-01, 10d\n  UI :after a1, 5d' },
  { when: 'dated history or a roadmap', type: 'timeline', source: 'timeline\n  title Releases\n  2024 : v1\n  2025 : v2 : v2.1' },
  { when: 'branches, merges, a release flow', type: 'gitGraph', source: 'gitGraph\n  commit\n  branch feature\n  commit\n  checkout main\n  merge feature' },
  { when: 'a topic broken into subtopics', type: 'mindmap', source: 'mindmap\n  root((Auth))\n    Sessions\n    Tokens\n      Refresh' },
  { when: 'shares of a whole', type: 'pie', source: 'pie title Errors\n  "Timeout" : 60\n  "5xx" : 40' },
  { when: 'sizes within a hierarchy (budget, bundle, disk)', type: 'treemap-beta', source: 'treemap-beta\n"Bundle"\n    "Vendor"\n        "react": 40\n    "App": 25' },
  { when: 'quantities flowing from sources to sinks', type: 'sankey', source: 'sankey\n\nGrid,Homes,113\nGrid,Industry,342' },
  { when: 'items placed on two axes (effort vs impact)', type: 'quadrantChart', source: 'quadrantChart\n  x-axis Low Effort --> High Effort\n  y-axis Low Impact --> High Impact\n  Cache: [0.2, 0.8]\n  Rewrite: [0.9, 0.6]' },
  { when: 'options scored on several criteria', type: 'radar-beta', source: 'radar-beta\n  axis s["Speed"], c["Cost"], e["Ease"]\n  curve a["Option A"]{4, 2, 5}\n  curve b["Option B"]{3, 4, 2}\n  max 5' },
  { when: 'candidate causes of one problem', type: 'ishikawa-beta', source: 'ishikawa-beta\n    Slow build\n    Tooling\n        Cold cache\n    Code\n        Barrel imports' },
  { when: 'services, stores and the links between them', type: 'architecture-beta', source: 'architecture-beta\n    service api(server)[API]\n    service db(database)[DB]\n    api:R --> L:db' },
  { when: 'bit or byte layout of a header', type: 'packet', source: 'packet\n0-15: "Source Port"\n16-31: "Destination Port"' },
  { when: 'a grammar or accepted syntax', type: 'railroad-ebnf-beta', source: 'railroad-ebnf-beta\nnumber = digit+ ;\ndigit = "0" | "1" ;' },
  { when: 'work items by column', type: 'kanban', source: 'kanban\n  todo[Todo]\n    t1[Write tests]\n  done[Done]\n    t2[Design]' },
  { when: 'what overlaps between sets', type: 'venn-beta', source: 'venn-beta\n  set A["Frontend"]\n  set B["Backend"]\n  union A,B["Shared"]' },
]

/** What Pele also draws, added so that every type on pele.run/examples is covered. */
/** @type {readonly Row[]} */
export const EXTRA = [
  { when: 'boxes laid out in rows and columns', type: 'block', source: 'block\n  columns 3\n  web["Web"] api["API"] db[("DB")]\n  web --> api\n  api --> db' },
  { when: 'a system, its users and its neighbours', type: 'C4Context', source: 'C4Context\n  Person(user, "Customer")\n  System(shop, "Shop")\n  System_Ext(bank, "Bank")\n  Rel(user, shop, "Orders")\n  Rel(shop, bank, "Charges")' },
  { when: 'screens, commands, events and read models in order', type: 'eventmodeling', source: 'eventmodeling\n\ntimeframe 01 ui CartUI\ntimeframe 02 command AddItem\ntimeframe 03 event ItemAdded' },
  { when: 'requirements traced to what satisfies and verifies them', type: 'requirementDiagram', source: 'requirementDiagram\n  requirement login {\n    id: "REQ-1"\n    text: "Users sign in."\n    risk: high\n    verifymethod: test\n  }\n  element auth {\n    type: "service"\n  }\n  auth - satisfies -> login' },
  { when: 'how each step of an experience feels', type: 'journey', source: 'journey\n  title Checkout\n  section Cart\n    Add item: 5: Shopper\n    Pay: 2: Shopper' },
  { when: 'an agent, its tools and the steps between', type: 'agentflow-beta', source: 'agentflow-beta TB\n  flow agent["Agent"]\n    ask["Question"]@{ shape: input }\n    plan["Plan"]@{ shape: task }\n    search["search"]@{ shape: tool }\n    answer["Answer"]@{ shape: action }\n    ask --> plan --> search --> answer\n  end' },
  { when: 'problems sorted by how knowable they are', type: 'cynefin-beta', source: 'cynefin-beta\n  complex\n    "New market"\n  complicated\n    "Slow query"\n  clear\n    "CRUD endpoint"\n  chaotic\n    "Outage"' },
  { when: 'who can do what in a system', type: 'usecase-beta', source: 'usecase-beta\ndirection LR\nactor Customer\nBrowse("Browse catalog")\nCustomer --> Browse' },
  { when: 'a value chain placed by how evolved each part is', type: 'wardley-beta', source: 'wardley-beta\ntitle Tea Shop\n\nanchor Customer [0.95, 0.6]\ncomponent Tea [0.7, 0.8]\ncomponent Kettle [0.4, 0.35]\n\nCustomer -> Tea\nTea -> Kettle' },
]

const indent = (/** @type {string} */ source) =>
  source
    .split('\n')
    .map(line => '    ' + line)
    .join('\n')

/** The `minimal` setting: the one fact that a mermaid block is drawn, and nothing on when or how. */
export const MINIMAL = [
  '# Diagrams',
  '',
  'This session draws every ```mermaid fenced block in a reply as a diagram, inline, in place of its source (renderer: Pele, Mermaid 12 syntax). A diagram is written straight into the reply like a table or a list: no tool call, no file, no skill to load.',
].join('\n')

export const GUIDANCE = [
  MINIMAL,
  '',
  'A diagram belongs in a reply when the content has a shape the reader would otherwise rebuild in their head: three or more steps with a branch or a loop, three or more parties exchanging messages, a set of states, a schema, a hierarchy, a dependency graph, a timeline, or numbers being compared. That holds mid-task as much as in a final answer: explaining code just read, laying out a plan before a multi-step change, reporting how the pieces of a finished change connect, tracing a bug through a call path.',
  '',
  'Prose stays the better choice when one sentence or a short list carries it, when the flow is a straight line of two or three steps, or when the person asked for a brief answer.',
  '',
  'The shape of the content picks the type:',
  '',
  ...[...CORE, ...MORE, ...EXTRA].flatMap(row => [`- ${row.when}: \`${row.type}\``, '', indent(row.source), '']),
  'What makes one read well:',
  '',
  '- One idea per diagram, about twelve nodes at most. A bigger picture is two diagrams.',
  '- Labels of a few words. A label holding punctuation or brackets is quoted: `A["GET /users (v2)"]`.',
  '- Node ids are plain words (`api`, `db`); `end` is reserved in flowcharts.',
  '- `flowchart LR` suits pipelines and `TD` suits decision trees; on a narrow screen the renderer turns a wide LR diagram vertical by itself.',
  '- One sentence before the block says what it shows. The prose after it adds what the picture cannot (why, caveats) rather than walking through it again.',
  '- No colors or `style` lines: the renderer themes the diagram to match the app in light and dark.',
  '',
  'Each mermaid block is parsed when the turn ends. One that fails to parse is shown to the reader as raw source, and its error (line, column, the offending line) comes back as feedback to correct.',
].join('\n')

// The two types the model does not write from the name alone. Asked for either
// with only `minimal` in place, it said it did not know the type and drew a
// flowchart (ablation, `syntax` group); every other type parsed.
const NEW_SYNTAX =
  'Two are newer than most references, and both take flowchart nodes and arrows: in `swimlane-beta LR` each `subgraph Name ... end` is a lane; in `agentflow-beta TB` a group is `flow id["Label"] ... end` and a node may end in `@{ shape: input }` (or `task`, `tool`, `action`).'

/**
 * The `compact` setting: when a diagram belongs, and the name of every type
 * that draws. No skeletons and no triggers, because the names carry both.
 */
const compact = (/** @type {(row: Row) => string} */ name) => [
  MINIMAL,
  '',
  'A diagram belongs in a reply when the content has a shape the reader would otherwise rebuild in their head, mid-task as much as in a final answer: explaining code just read, planning a change, tracing a bug. Prose stays the better choice when a sentence or a short list carries it.',
  '',
  'The shape of the content picks the type, and all of these draw: ' + [...CORE, ...MORE, ...EXTRA].map(name).join(', ') + '.',
  '',
  NEW_SYNTAX,
  '',
  'No colors or `style` lines: the renderer themes the diagram.',
].join('\n')

export const COMPACT = compact(row => `\`${row.type}\``)

/** An arm for the ablation only: `compact` with each type's trigger beside its name, to see which types need one. */
export const TRIGGERS = compact(row => `\`${row.type}\` (${row.when})`)

// What the ablation's `types` and `syntax` groups say each type needs, on
// claude-fable-5-2 and claude-opus-5-5. Most are reached for and written
// correctly from the name alone. Two lose to a habit unless the name comes
// with its trigger (a folder layout becomes an ASCII tree, a list of causes a
// flowchart). Eight are written wrongly or avoided unless a skeleton is shown.
const BY_TRIGGER = ['treeView-beta', 'ishikawa-beta']
const BY_SKELETON = ['swimlane-beta', 'agentflow-beta', 'usecase-beta', 'eventmodeling', 'requirementDiagram', 'cynefin-beta', 'railroad-ebnf-beta', 'venn-beta']

/** The `tuned` setting: `compact`, with a trigger or a skeleton only for the types that were shown to need one. */
export const TUNED = (() => {
  const all = [...CORE, ...MORE, ...EXTRA]
  const named = all.filter(row => !BY_SKELETON.includes(row.type))
  const shown = BY_SKELETON.map(type => all.find(row => row.type === type))
  return [
    MINIMAL,
    '',
    'A diagram belongs in a reply when the content has a shape the reader would otherwise rebuild in their head, mid-task as much as in a final answer: explaining code just read, planning a change, tracing a bug. Prose stays the better choice when a sentence or a short list carries it.',
    '',
    'The shape of the content picks the type, and all of these draw: ' +
      named.map(row => (BY_TRIGGER.includes(row.type) ? `\`${row.type}\` (${row.when})` : `\`${row.type}\``)).join(', ') + '.',
    '',
    'These draw too. Their syntax is newer than most references, so each is shown:',
    '',
    ...shown.flatMap(row => [`- ${row.when}: \`${row.type}\``, '', indent(row.source), '']),
    'No colors or `style` lines: the renderer themes the diagram.',
  ].join('\n')
})()

