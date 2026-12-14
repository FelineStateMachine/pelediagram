import type { Register } from 'claude-code'
import { split } from './fences.js'
import { draw } from './draw.js'

// The drawing half of the plugin: a reply's mermaid blocks become SVG in place.
//
// The two halves Claude itself meets are command hooks in hooks.json, since
// those run in every kind of session, a managed or cloud one included:
//   SessionStart  scripts/context.mjs  when a diagram fits and how to write one
//   Stop          scripts/check.mjs    a block that does not parse goes back to fix

type Part = { kind: 'svg'; source: string; alt: string } | { kind: 'markdown'; text: string }

/** The largest SVG an `Svg` element takes. */
const SVG_LIMIT = 131072

export const register: Register = on => {
  // A reply holding a mermaid block that parses is drawn as its prose and its
  // diagrams in order. Anything else is left to the app, untouched.
  on('ui.render', { component: 'AssistantMessage' }, ($, e, next) => {
    if (!e.props.text.includes('mermaid')) return next(e)
    // Only these two apps have an Svg element; the terminal and a phone keep the source.
    if (e.surface !== 'desktop' && e.surface !== 'vscode') return next(e)
    const { Box, Markdown, Svg } = $.ui.resolve(e)

    const parts: Part[] = split(e.props.text).map(segment => {
      if (segment.kind === 'prose') return { kind: 'markdown', text: segment.text }
      const drawn = draw(segment.source)
      return drawn.ok && drawn.svg.length <= SVG_LIMIT
        ? { kind: 'svg', source: drawn.svg, alt: `${drawn.type} diagram` }
        : { kind: 'markdown', text: segment.raw }
    })
    if (!parts.some(part => part.kind === 'svg')) return next(e)

    return Box({
      flexDirection: 'column',
      rowGap: 1,
      children: parts
        .filter(part => part.kind === 'svg' || part.text.trim() !== '')
        .map(part =>
          part.kind === 'svg'
            ? Svg({ source: part.source, alt: part.alt })
            : Markdown({ text: part.text }),
        ),
    })
  })
}
