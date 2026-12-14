// Renders one mermaid source with Pele, remembering the answer: a reply is
// redrawn many times while it streams and scrolls.
import { PeleError, render } from './vendor/pele.js'

/** @typedef {{ ok: true, svg: string, type: string } | { ok: false, error: string }} Drawn */

const CACHE_LIMIT = 200

// Pele's colors are CSS variables with light defaults; these are the dark
// ones, applied by the SVG itself where the app is dark.
const DARK =
  '<style>@media (prefers-color-scheme:dark){svg.pele{' +
  '--pele-bg:#1e1e1e;--pele-fg:#e8e8e8;--pele-muted:#a3a3a3;--pele-line:#cfcfcf;' +
  '--pele-surface:#2a2a2a;--pele-surface-alt:#363636;--pele-border:#707070}}</style>'

/** @type {Map<string, Drawn>} */
const cache = new Map()

/** @param {string} source @returns {Drawn} */
export function draw(source) {
  const hit = cache.get(source)
  if (hit !== undefined) return hit
  /** @type {Drawn} */
  let drawn
  try {
    // Links and images are off: a reply's diagram never fetches or navigates.
    const result = render(source, { links: false, images: false })
    const at = result.svg.indexOf('>') + 1
    drawn = { ok: true, svg: result.svg.slice(0, at) + DARK + result.svg.slice(at), type: result.type }
  } catch (error) {
    if (!(error instanceof PeleError)) throw error
    const where = error.line > 0 ? `line ${error.line}, column ${error.column}: ` : ''
    drawn = { ok: false, error: `${where}${error.message}` }
  }
  if (cache.size >= CACHE_LIMIT) cache.clear()
  cache.set(source, drawn)
  return drawn
}
