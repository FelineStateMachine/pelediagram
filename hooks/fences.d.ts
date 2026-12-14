export type Segment =
  | { kind: 'prose'; text: string }
  | { kind: 'mermaid'; source: string; raw: string }
export function split(markdown: string): Segment[]
export function mermaidBlocks(markdown: string): string[]
