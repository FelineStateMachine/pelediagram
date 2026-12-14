// Placement test: does the guidance given at SessionStart still work many turns
// later, and does a one-line reminder beside each user message help?
//
// Each run is one headless conversation in fixture/. With `pos` first, the
// target prompt is the only message. With `pos` late, eight short questions
// about the repo come before it, none of which wants a diagram. With `pos`
// far there are sixteen, and between them three reads of 600 log lines each,
// which puts well over 100,000 tokens between the guidance and the target. The reminder
// is scripts/remind.mjs as a UserPromptSubmit hook, passed through --settings.
//
//   COND=opus node late.mjs run [reps] [concurrency]
//   node late.mjs score [cond]
//
// Environment for `run`: ARMS (default compact,full), REMIND (default off,on),
// POS (default first,late; also far), ONLY (target ids).
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mermaidBlocks } from '../hooks/fences.js'
import { PeleError, render } from '../hooks/vendor/pele.js'
import { CONDS } from './runs.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const prompts = JSON.parse(readFileSync(join(here, 'prompts.json'), 'utf8'))
const byId = Object.fromEntries(prompts.map(p => [p.id, p]))

const TARGETS = ['m01-order-lifecycle', 'm03-double-charge', 'm05-data-model', 't-treeView', 't-timeline', 't-quadrantChart']
const FILLERS = [
  'What does src/queue.js export?',
  'How long does the worker sleep when there are no jobs?',
  'Which file sets the retry backoff, and what is it?',
  'How many attempts does a charge job get before it gives up?',
  'Does package.json declare any dependencies?',
  'What columns does the jobs table have?',
  'Is `move` in src/orders/service.js a good name? One sentence.',
  'Where is the HTTP port set?',
]

const MORE_FILLERS = [
  'What does src/db.js export?',
  'Which statuses can an order move to from paid?',
  'What does the payment provider return when a charge succeeds?',
  'Is reserved stock released when an order is cancelled?',
  'Which carrier does src/shipping.js use?',
  'Which HTTP routes does src/server.js define?',
  'Is there a unique constraint on the payments table?',
  'What scripts does package.json define?',
]

// Something long and dull to read, written once: 1,800 lines of made-up server log.
const ballast = join(here, 'ballast', 'app.log')
function ensureBallast() {
  if (existsSync(ballast)) return
  mkdirSync(dirname(ballast), { recursive: true })
  let seed = 42
  const rand = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n
  const paths = ['/orders', '/orders/:id', '/health', '/inventory', '/payments/webhook']
  const lines = Array.from({ length: 1800 }, (_, i) => {
    const level = rand(40) === 0 ? 'ERROR' : rand(12) === 0 ? 'WARN ' : 'INFO '
    const t = new Date(Date.UTC(2026, 2, 14, 9, 0, 0) + i * 1370).toISOString()
    return `${t} ${level} [http] request id=${rand(0xffffff).toString(16).padStart(6, '0')} path=${paths[rand(paths.length)]} status=${level === 'ERROR' ? 500 : 200 + rand(2)} ms=${5 + rand(400)}`
  })
  writeFileSync(ballast, lines.join('\n') + '\n')
}
const BALLAST = [1, 601, 1201].map(from => `Read lines ${from} to ${from + 599} of ${ballast} with the Read tool (the whole range, not a search) and tell me how many of them are ERROR lines.`)

const list = (name, fallback) => process.env[name]?.split(',').filter(Boolean) ?? fallback
const types = text =>
  mermaidBlocks(text).map(source => {
    try {
      return { type: render(source).type, ok: true }
    } catch (error) {
      if (!(error instanceof PeleError)) throw error
      return { type: error.type ?? 'unknown', ok: false }
    }
  })

function converse(cond, arm, remind, pos, id, rep) {
  const out = join(here, 'late', cond, `${arm}-${remind}-${pos}`, `${id}-${rep}.json`)
  if (existsSync(out)) return Promise.resolve('skip')
  mkdirSync(dirname(out), { recursive: true })
  const settings = {
    pluginConfigs: { 'pele-diagrams@inline': { options: { guidance: arm, check: false } } },
    ...(remind === 'on'
      ? { hooks: { UserPromptSubmit: [{ hooks: [{ type: 'command', command: `node "${join(root, 'scripts', 'remind.mjs')}"`, timeout: 10 }] }] } }
      : {}),
  }
  const before = pos === 'late' ? FILLERS : pos === 'far' ? [...FILLERS, ...BALLAST, ...MORE_FILLERS] : []
  const messages = [...before, byId[id].prompt]
  const args = [
    '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
    '--plugin-dir', root, '--settings', JSON.stringify(settings), '--tools', CONDS[cond].tools, '--model', CONDS[cond].model,
    '--setting-sources', '', '--strict-mcp-config', '--exclude-dynamic-system-prompt-sections',
    ...(pos === 'far' ? ['--add-dir', dirname(ballast)] : []),
  ]
  return new Promise(resolve => {
    const child = spawn('claude', args, { cwd: join(here, 'fixture'), stdio: ['pipe', 'pipe', 'pipe'] })
    let stdout = '', stderr = '', sent = 0, seen = 0
    // One message at a time: messages that queue up while a turn runs are answered together as one turn.
    const send = () => child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: messages[sent++] } }) + '\n')
    child.stdout.on('data', d => {
      stdout += d
      // Count finished turns among the complete lines; "type" is not the first key of a result event.
      const results = stdout.slice(0, stdout.lastIndexOf('\n') + 1).split('\n').filter(line => /"type":"result"/.test(line) && JSON.parse(line).type === 'result').length
      while (seen < results) {
        seen++
        if (sent < messages.length) send()
        else child.stdin.end()
      }
    })
    child.stderr.on('data', d => (stderr += d))
    send()
    const timer = setTimeout(() => child.kill('SIGKILL'), 40 * 60 * 1000)
    child.on('close', code => {
      clearTimeout(timer)
      try {
        const events = stdout.split('\n').filter(Boolean).map(line => JSON.parse(line))
        const results = events.filter(e => e.type === 'result')
        if (results.length !== messages.length || results.some(r => r.is_error || typeof r.result !== 'string')) throw new Error('missing or failed turns')
        const last = results.at(-1)
        writeFileSync(out, JSON.stringify({
          cond, arm, remind, pos, id, rep,
          replies: results.map(r => r.result),
          usage: last.usage, cost: last.total_cost_usd, turns: results.reduce((n, r) => n + (r.num_turns ?? 0), 0),
          model: Object.keys(last.modelUsage ?? {}),
        }))
        resolve('ok')
      } catch (error) {
        writeFileSync(out + '.err', `exit ${code}\n${error.message}\n${stderr.slice(-2000)}\n${stdout.slice(-3000)}`)
        resolve('fail')
      }
    })
  })
}

async function run() {
  const cond = process.env.COND
  if (!CONDS[cond]) throw new Error(`COND must be one of ${Object.keys(CONDS).join(', ')}`)
  const reps = Number(process.argv[3] ?? 3), concurrency = Number(process.argv[4] ?? 6)
  const only = list('ONLY', TARGETS)
  ensureBallast()
  const jobs = []
  for (let rep = 1; rep <= reps; rep++)
    for (const pos of list('POS', ['first', 'late']))
      for (const id of only)
        for (const arm of list('ARMS', ['compact', 'full']))
          for (const remind of list('REMIND', ['off', 'on'])) jobs.push([cond, arm, remind, pos, id, rep])
  const tally = { ok: 0, skip: 0, fail: 0 }
  let next = 0
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < jobs.length) {
      const outcome = await converse(...jobs[next++])
      tally[outcome]++
      if (outcome !== 'skip' && (tally.ok + tally.fail) % 10 === 0) console.log(new Date().toISOString(), JSON.stringify(tally), `of ${jobs.length}`)
    }
  }))
  console.log('done', JSON.stringify(tally))
}

function score() {
  const cond = process.argv[3] ?? 'opus'
  const dir = join(here, 'late', cond)
  const rows = []
  for (const cell of existsSync(dir) ? readdirSync(dir) : []) {
    for (const file of readdirSync(join(dir, cell)).filter(f => f.endsWith('.json'))) {
      const r = JSON.parse(readFileSync(join(dir, cell, file), 'utf8'))
      const target = types(r.replies.at(-1))
      const expect = byId[r.id].expect
      rows.push({
        cond, arm: r.arm, remind: r.remind, pos: r.pos, id: r.id, rep: r.rep,
        diagram: target.length > 0, drawn: target.some(b => b.ok && expect.includes(b.type)), types: target.map(b => b.type),
        failed: target.filter(b => !b.ok).length,
        fillers: r.replies.length - 1, fillerDiagrams: r.replies.slice(0, -1).filter(text => mermaidBlocks(text).length > 0).length,
        cost: r.cost, prefix: (r.usage?.cache_read_input_tokens ?? 0) + (r.usage?.cache_creation_input_tokens ?? 0),
      })
    }
  }
  const cells = [...new Set(rows.map(r => `${r.pos}/${r.arm}/${r.remind}`))].sort()
  console.log(`placement, ${cond}: ${rows.length} conversations, list cost $${rows.reduce((n, r) => n + r.cost, 0).toFixed(2)}\n`)
  console.log('pos/arm/reminder'.padEnd(24), 'n'.padStart(3), ' diagram', ' expected', ' parse-fail', ' fillers-with-diagram', ' context-at-target')
  for (const cell of cells) {
    const rs = rows.filter(r => `${r.pos}/${r.arm}/${r.remind}` === cell)
    const fill = rs.reduce((n, r) => n + r.fillers, 0)
    console.log(
      cell.padEnd(24), String(rs.length).padStart(3),
      `${rs.filter(r => r.diagram).length}/${rs.length}`.padStart(8), `${rs.filter(r => r.drawn).length}/${rs.length}`.padStart(9),
      String(rs.reduce((n, r) => n + r.failed, 0)).padStart(11), `${rs.reduce((n, r) => n + r.fillerDiagrams, 0)}/${fill}`.padStart(21),
      String(Math.round(rs.reduce((n, r) => n + r.prefix, 0) / rs.length)).padStart(18),
    )
  }
  console.log('\nper target: expected type drawn, of repeats')
  for (const id of TARGETS) {
    console.log(id.padEnd(22), cells.map(cell => {
      const rs = rows.filter(r => r.id === id && `${r.pos}/${r.arm}/${r.remind}` === cell)
      return `${cell} ${rs.filter(r => r.drawn).length}/${rs.length}`
    }).join('  |  '))
  }
  writeFileSync(join(here, `late-${cond}.json`), JSON.stringify(rows, null, 1))
}

if (process.argv[2] === 'run') await run()
else if (process.argv[2] === 'score') score()
else console.log('usage: COND=opus node late.mjs run [reps] [concurrency] | node late.mjs score [cond]')
