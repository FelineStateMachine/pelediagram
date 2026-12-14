#!/usr/bin/env node
// UserPromptSubmit hook: one line beside each user message saying that mermaid
// blocks draw, for the turns that come long after the SessionStart guidance.
// Not wired into hooks.json: ablation/late.mjs passes it through --settings to
// measure whether it earns its tokens (about 30 a turn).
//
// argv[2] "false" turns it off.
export const REMINDER =
  'Reminder: a ```mermaid block in a reply is drawn inline as a diagram. Use one where the answer has a shape; skip it where a sentence or a short list carries it.'

if ((process.argv[2] || process.env.CLAUDE_PLUGIN_OPTION_REMIND) !== 'false') {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: REMINDER } }))
}
