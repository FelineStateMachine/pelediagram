// Tests for the two command hooks. Run: node --test scripts/
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const run = (script, args, input = '', env = {}) =>
  spawnSync(process.execPath, [join(here, script), ...args], { input, encoding: 'utf8', env: { PATH: process.env.PATH, ...env } })
const fenced = source => '```mermaid\n' + source + '\n```'
const GOOD = 'flowchart LR\n  A[Draft] --> B[Published]'
const BAD = 'flowchart LR\n  A[Draft --> B'
const stop = (message, active = false, args = []) =>
  run('check.mjs', args, JSON.stringify({ stop_hook_active: active, last_assistant_message: message }))

test('context: tuned, full, compact, minimal and off', () => {
  const context = level => {
    const { stdout } = run('context.mjs', level ? [level] : [])
    return stdout ? JSON.parse(stdout).hookSpecificOutput.additionalContext : undefined
  }
  assert.match(context(), /sequenceDiagram/)
  assert.equal(context('tuned'), context())
  assert.ok(context().length < context('full').length / 2)
  assert.match(context('compact'), /wardley-beta/)
  assert.ok(context('compact').length < context().length)
  assert.match(context('minimal'), /mermaid/)
  assert.doesNotMatch(context('minimal'), /sequenceDiagram/)
  assert.equal(context('off'), undefined)
})

test('options: read from the environment Claude Code sets, with defaults when unset', () => {
  const context = env => {
    const { stdout } = run('context.mjs', [], '', env)
    return stdout ? JSON.parse(stdout).hookSpecificOutput.additionalContext : undefined
  }
  assert.match(context({}), /sequenceDiagram/)
  assert.equal(context({ CLAUDE_PLUGIN_OPTION_GUIDANCE: 'off' }), undefined)
  assert.doesNotMatch(context({ CLAUDE_PLUGIN_OPTION_GUIDANCE: 'minimal' }), /sequenceDiagram/)
  const input = JSON.stringify({ stop_hook_active: false, last_assistant_message: fenced(BAD) })
  assert.match(run('check.mjs', [], input, {}).stdout, /block/)
  assert.equal(run('check.mjs', [], input, { CLAUDE_PLUGIN_OPTION_CHECK: 'false' }).stdout, '')
})

test('check: a broken diagram is sent back with its position', () => {
  const out = JSON.parse(stop('Flow:\n\n' + fenced(BAD)).stdout)
  assert.equal(out.decision, 'block')
  assert.match(out.reason, /line 2/)
})

test('check: a good diagram, a second try, the option off, and bad input all end the turn', () => {
  assert.equal(stop(fenced(GOOD)).stdout, '')
  assert.equal(stop(fenced(BAD), true).stdout, '')
  assert.equal(stop(fenced(BAD), false, ['false']).stdout, '')
  const garbage = run('check.mjs', [], 'not json')
  assert.equal(garbage.stdout, '')
  assert.equal(garbage.status, 0)
})
