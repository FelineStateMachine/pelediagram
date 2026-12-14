#!/usr/bin/env node
// SessionStart hook: hands Claude the diagram guidance as context at the start
// of the conversation (and again after /clear or a compaction). The text is
// fixed, so it sits in the cached prefix of every later request.
//
// The plugin's `guidance` option: full (default), tuned, compact, minimal or off
// (and triggers, for the ablation). Claude Code hands a hook each option that is
// set as CLAUDE_PLUGIN_OPTION_<NAME>; one left unset is simply absent, which is
// why it is read from there and not from a ${user_config.guidance} argument: that
// fails the whole hook when the option has no saved value. argv[2] overrides it.
import { COMPACT, GUIDANCE, MINIMAL, TRIGGERS, TUNED } from '../hooks/guidance.js'

const level = process.argv[2] || process.env.CLAUDE_PLUGIN_OPTION_GUIDANCE || 'full'
const text = level === 'off' ? undefined : level === 'minimal' ? MINIMAL : level === 'compact' ? COMPACT : level === 'triggers' ? TRIGGERS : level === 'tuned' ? TUNED : GUIDANCE
if (text !== undefined) {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text } }))
}
