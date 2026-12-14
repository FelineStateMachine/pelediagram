#!/usr/bin/env node
// Stop hook: parses every mermaid block in the reply that ended the turn. One
// that fails sends Pele's error back to Claude, which gets one more go at it.
//
// The plugin's `check` option, from CLAUDE_PLUGIN_OPTION_CHECK (see context.mjs)
// or argv[2]; "false" turns the check off.
// Any fault here exits 0 with no output: a parser problem never holds a turn open.
import { mermaidBlocks } from '../hooks/fences.js'
import { draw } from '../hooks/draw.js'

try {
  if ((process.argv[2] || process.env.CLAUDE_PLUGIN_OPTION_CHECK) === 'false') process.exit(0)
  let stdin = ''
  for await (const chunk of process.stdin) stdin += chunk
  const input = JSON.parse(stdin)
  // Already continuing from a block: never loop on a diagram that won't fix.
  if (input.stop_hook_active) process.exit(0)
  const failures = mermaidBlocks(input.last_assistant_message ?? '')
    .map((source, index) => ({ index: index + 1, drawn: draw(source) }))
    .flatMap(({ index, drawn }) => (drawn.ok ? [] : [`Block ${index}: ${drawn.error}`]))
  if (failures.length > 0) {
    process.stdout.write(JSON.stringify({
      decision: 'block',
      reason:
        `pele-diagrams: ${failures.length === 1 ? 'a mermaid block' : 'mermaid blocks'} in that reply did not parse, ` +
        'so the reader sees raw source where a diagram should be.\n\n' +
        failures.join('\n\n').slice(0, 3000) +
        '\n\nSend only the corrected diagram, with one line saying it replaces the one above.',
    }))
  }
} catch {
  // Fail open.
}
