// Splits a reply's markdown into prose and top-level ```mermaid blocks.
//
// A mermaid fence nested in another fence (a ```markdown example showing how
// to write one) stays prose, and so does a fence that never closes: while a
// reply streams, the open block is still growing and is left as source.

/** @typedef {{ kind: 'prose', text: string } | { kind: 'mermaid', source: string, raw: string }} Segment */

const OPEN = /^ {0,3}(`{3,}|~{3,})\s*([^\s`]*)[^`]*$/

/** @param {string} markdown @returns {Segment[]} */
export function split(markdown) {
  const lines = markdown.split('\n')
  /** @type {Segment[]} */
  const segments = []
  /** @type {string[]} */
  let prose = []
  /** @type {{ fence: string, isMermaid: boolean, lines: string[] } | undefined} */
  let block

  const flushProse = () => {
    if (prose.length > 0) segments.push({ kind: 'prose', text: prose.join('\n') })
    prose = []
  }

  for (const line of lines) {
    if (block === undefined) {
      const open = OPEN.exec(line)
      if (open === null) {
        prose.push(line)
        continue
      }
      block = {
        fence: open[1] ?? '```',
        isMermaid: (open[2] ?? '').toLowerCase() === 'mermaid',
        lines: [line],
      }
      continue
    }
    block.lines.push(line)
    const trimmed = line.trim()
    const closes =
      trimmed.length >= block.fence.length &&
      trimmed.startsWith(block.fence) &&
      trimmed.split('').every(c => c === block?.fence[0])
    if (!closes) continue
    if (block.isMermaid) {
      flushProse()
      segments.push({
        kind: 'mermaid',
        source: block.lines.slice(1, -1).join('\n'),
        raw: block.lines.join('\n'),
      })
    } else {
      prose.push(...block.lines)
    }
    block = undefined
  }
  // An unclosed fence is still being written: keep it as it reads.
  if (block !== undefined) prose.push(...block.lines)
  flushProse()
  return segments
}

export const mermaidBlocks = (/** @type {string} */ markdown) =>
  split(markdown).flatMap(segment => (segment.kind === 'mermaid' ? [segment.source] : []))
