#!/usr/bin/env node
// SessionStart hook: hands Claude the diagram guidance as context at the start
// of the conversation (and again after /clear or a compaction). The text is
// fixed, so it sits in the cached prefix of every later request.
//
// argv[2] is the plugin's `guidance` option: full (default), tuned, compact, minimal or off (and triggers, for the ablation).
import { COMPACT, GUIDANCE, MINIMAL, TRIGGERS, TUNED } from '../hooks/guidance.js'

const level = process.argv[2] ?? 'full'
const text = level === 'off' ? undefined : level === 'minimal' ? MINIMAL : level === 'compact' ? COMPACT : level === 'triggers' ? TRIGGERS : level === 'tuned' ? TUNED : GUIDANCE
if (text !== undefined) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }))
}
