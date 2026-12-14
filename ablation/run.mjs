// Runs prompts in arms, `REPS` times each, headless. Resumable: a run already
// on record is skipped.
//
//   node run.mjs [reps] [concurrency]
//
// Environment:
//   COND    a condition from runs.mjs (opus, fable). Without it, the first-pass
//           setup: the CLI's default model, each prompt's own tools and arms.
//   GROUPS  only these prompt groups, comma-separated
//   ONLY    only these prompt ids
//   ARMS    only these arms. Under a condition the default is every arm, and
//           minimal, compact, tuned and full for the `syntax` group.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { COMPACT, GUIDANCE, MINIMAL, TUNED } from '../hooks/guidance.js'
import { ARMS, CONDS, key, loadRuns } from './runs.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const REPS = Number(process.argv[2] ?? 3)
const CONCURRENCY = Number(process.argv[3] ?? 6)
const COND = process.env.COND || undefined
if (COND && !CONDS[COND]) throw new Error(`unknown COND ${COND}: ${Object.keys(CONDS).join(', ')}`)
const cond = COND ? CONDS[COND] : undefined
const list = name => process.env[name]?.split(',').filter(Boolean)
const ONLY = list('ONLY'), GROUPS = list('GROUPS'), WANT = list('ARMS')

const done = new Set(loadRuns(here).map(key))
const empty = join(here, 'empty')
mkdirSync(empty, { recursive: true })
const prompts = JSON.parse(readFileSync(join(here, 'prompts.json'), 'utf8'))
  .filter(p => !ONLY || ONLY.includes(p.id))
  .filter(p => !GROUPS || GROUPS.includes(p.group))

// Which text each arm was given, so a later change to the guidance cannot pass for the one that was run.
// `triggers` is on record but no longer a setting of the plugin, so it has no text and is not run.
const TEXT = { off: '', minimal: MINIMAL, compact: COMPACT, tuned: TUNED, full: GUIDANCE }
const textId = arm => createHash('sha256').update(TEXT[arm]).digest('hex').slice(0, 8)

const settings = arm =>
  JSON.stringify({ pluginConfigs: { 'pele-diagrams@inline': { options: { guidance: arm, check: false } } } })

function run(arm, p, rep) {
  const record = { ...(COND ? { cond: COND } : {}), arm, id: p.id, rep }
  const out = join(here, 'runs', ...(COND ? [COND] : []), arm, `${p.id}-${rep}.json`)
  if (existsSync(out) || done.has(key(record))) return Promise.resolve('skip')
  mkdirSync(dirname(out), { recursive: true })
  const tools = cond?.tools ?? p.tools ?? (p.repo ? 'Read,Grep,Glob' : '')
  const args = [
    '-p', p.prompt, '--output-format', 'json', '--no-session-persistence',
    '--plugin-dir', join(here, '..'), '--settings', settings(arm),
    '--tools', tools,
    // Nothing of the person running this: no user settings, CLAUDE.md, plugins or MCP servers.
    '--setting-sources', '', '--strict-mcp-config',
    // With the default tools the prompt is about 20,000 tokens, as in a real session. Keeping
    // the per-run parts (cwd, environment) out of it lets every run read it from cache.
    ...(tools === 'default' ? ['--exclude-dynamic-system-prompt-sections'] : []),
    ...(cond ? ['--model', cond.model] : []),
  ]
  return new Promise(resolve => {
    const child = spawn('claude', args, { cwd: p.repo ? join(here, 'fixture') : empty, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = '', stderr = ''
    child.stdout.on('data', d => (stdout += d))
    child.stderr.on('data', d => (stderr += d))
    const timer = setTimeout(() => child.kill('SIGKILL'), 8 * 60 * 1000)
    child.on('close', code => {
      clearTimeout(timer)
      try {
        const j = JSON.parse(stdout)
        // An empty reply is a run that went wrong (output tokens spent, no text), not an answer without a diagram.
        if (j.is_error || typeof j.result !== 'string' || j.result.trim() === '') throw new Error('error or empty result')
        writeFileSync(out, JSON.stringify({
          ...record, result: j.result, usage: j.usage, cost: j.total_cost_usd, turns: j.num_turns,
          model: Object.keys(j.modelUsage ?? {}), ...(COND ? { text: textId(arm) } : {}),
        }))
        resolve('ok')
      } catch {
        writeFileSync(out + '.err', `exit ${code}\n${stderr.slice(-2000)}\n${stdout.slice(-2000)}`)
        resolve('fail')
      }
    })
  })
}

const armsFor = p => (COND ? (p.group === 'syntax' ? ['minimal', 'compact', 'tuned', 'full'] : ARMS) : p.arms ?? ARMS).filter(arm => arm in TEXT && (!WANT || WANT.includes(arm)))
const jobs = []
for (let rep = 1; rep <= REPS; rep++) for (const p of prompts) for (const arm of armsFor(p)) jobs.push([arm, p, rep])
const tally = { ok: 0, skip: 0, fail: 0 }
let next = 0
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (next < jobs.length) {
    const [arm, p, rep] = jobs[next++]
    const outcome = await run(arm, p, rep)
    tally[outcome]++
    if (outcome !== 'skip' && (tally.ok + tally.fail) % 20 === 0) console.log(new Date().toISOString(), JSON.stringify(tally), `of ${jobs.length}`)
  }
}))
console.log('done', JSON.stringify(tally))
