// Scores the runs mechanically: no model judges anything. For each reply it
// finds the mermaid blocks, parses each with Pele, and reads off its type.
// Usage: node score.mjs [cond]  -> prints a summary and writes results.json,
// or results-<cond>.json for a condition from runs.mjs (opus, fable).
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mermaidBlocks } from '../hooks/fences.js'
import { PeleError, render } from '../hooks/vendor/pele.js'
import { ARMS, loadRuns, saveRuns } from './runs.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const prompts = JSON.parse(readFileSync(join(here, 'prompts.json'), 'utf8'))
const byId = Object.fromEntries(prompts.map(p => [p.id, p]))

const GROUPS = [...new Set(prompts.map(p => p.group))]
// runs.jsonl plus anything new in runs/, written back so the kept copy is complete.
const runs = loadRuns(here)
saveRuns(here, runs)
const COND = process.argv[2] || undefined

const rows = []
{
  for (const run of runs) {
    const arm = run.arm
    const p = byId[run.id]
    if (!p || run.cond !== COND) continue
    const blocks = mermaidBlocks(run.result).map(source => {
      try {
        return { type: render(source).type, ok: true, lines: source.trim().split('\n').length }
      } catch (error) {
        if (!(error instanceof PeleError)) throw error
        return { type: error.type ?? 'unknown', ok: false, code: error.code, lines: source.trim().split('\n').length, error: `${error.code} at ${error.line}:${error.column}: ${error.snippet ?? ''}`.trim() }
      }
    })
    const types = blocks.map(b => b.type)
    rows.push({
      arm, id: run.id, group: p.group, rep: run.rep,
      diagrams: blocks.length, types, failed: blocks.filter(b => !b.ok).length,
      hit: types.some(t => p.expect.includes(t)),
      // The expected type, and it parsed: what a reader would actually see drawn.
      drawn: blocks.some(b => b.ok && p.expect.includes(b.type)),
      ...(blocks.some(b => !b.ok) ? { errors: blocks.filter(b => !b.ok).map(b => b.error) } : {}),
      onlyFlowchart: blocks.length > 0 && types.every(t => t === 'flowchart'),
      // A table or an ASCII drawing is the usual stand-in when no diagram is used.
      asciiArt: /[┌└├│─╭╰]|-->|──>|\+--/.test(run.result.replace(/```mermaid[\s\S]*?```/g, '')),
      chars: run.result.length,
      cacheRead: run.usage?.cache_read_input_tokens ?? 0,
      cacheCreate: run.usage?.cache_creation_input_tokens ?? 0,
      output: run.usage?.output_tokens ?? 0,
      cost: run.cost ?? 0,
    })
  }
}

const pct = (n, d) => (d === 0 ? '  n/a' : `${String(Math.round((100 * n) / d)).padStart(3)}%`)
const mean = xs => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length)
const summary = {}
console.log(`runs scored: ${rows.length}\n`)
for (const group of GROUPS) {
  if (!rows.some(r => r.group === group)) continue
  console.log(`== ${group}`)
  for (const arm of ARMS) {
    const rs = rows.filter(r => r.arm === arm && r.group === group)
    if (rs.length === 0) continue
    const withDiagram = rs.filter(r => r.diagrams > 0)
    const blocks = rs.reduce((n, r) => n + r.diagrams, 0)
    const s = {
      n: rs.length,
      diagramRate: withDiagram.length / (rs.length || 1),
      expectedTypeRate: rs.filter(r => r.hit).length / (rs.length || 1),
      flowchartOnlyShare: withDiagram.filter(r => r.onlyFlowchart).length / (withDiagram.length || 1),
      blocks,
      parseFailures: rs.reduce((n, r) => n + r.failed, 0),
      asciiRate: rs.filter(r => r.asciiArt).length / (rs.length || 1),
      meanChars: Math.round(mean(rs.map(r => r.chars))),
      meanOutputTokens: Math.round(mean(rs.map(r => r.output))),
    }
    summary[`${group}/${arm}`] = s
    console.log(
      `${arm.padEnd(8)} n=${String(s.n).padStart(2)}  diagram ${pct(withDiagram.length, rs.length)}  expected-type ${pct(rs.filter(r => r.hit).length, rs.length)}` +
      `  flowchart-only ${pct(withDiagram.filter(r => r.onlyFlowchart).length, withDiagram.length)}  blocks ${String(blocks).padStart(2)}  parse-fail ${s.parseFailures}` +
      `  ascii/arrows ${pct(rs.filter(r => r.asciiArt).length, rs.length)}  out-tokens ${s.meanOutputTokens}`,
    )
  }
  console.log()
}

console.log('== diagram types drawn, all groups')
const typeCounts = {}
for (const arm of ARMS) {
  const counts = {}
  for (const r of rows.filter(r => r.arm === arm)) for (const t of r.types) counts[t] = (counts[t] ?? 0) + 1
  typeCounts[arm] = counts
  console.log(arm.padEnd(8), Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join(', ') || '(none)')
}

console.log('\n== per prompt: replies with a diagram / with the expected type (of 3), types seen')
const perPrompt = []
for (const p of prompts) {
  const cells = ARMS.filter(arm => rows.some(r => r.arm === arm && r.id === p.id)).map(arm => {
    const rs = rows.filter(r => r.arm === arm && r.id === p.id)
    return { arm, n: rs.length, withDiagram: rs.filter(r => r.diagrams > 0).length, hit: rs.filter(r => r.hit).length, drawn: rs.filter(r => r.drawn).length, failed: rs.reduce((n, r) => n + r.failed, 0), types: [...new Set(rs.flatMap(r => r.types))] }
  })
  if (cells.length === 0) continue
  perPrompt.push({ id: p.id, group: p.group, expect: p.expect, cells })
  console.log(p.id.padEnd(20), cells.map(c => `${c.arm} ${c.withDiagram}/${c.hit} [${c.types.join(',')}]${c.failed ? ` parse-fail ${c.failed}` : ''}`).join('  |  '))
}

console.log('\n== cache and cost')
const cache = {}
for (const arm of ARMS) {
  const rs = rows.filter(r => r.arm === arm)
  cache[arm] = { meanRead: Math.round(mean(rs.map(r => r.cacheRead))), meanCreate: Math.round(mean(rs.map(r => r.cacheCreate))), cost: rs.reduce((n, r) => n + r.cost, 0) }
  console.log(arm.padEnd(8), `mean cache read ${cache[arm].meanRead}  mean cache write ${cache[arm].meanCreate}  list cost $${cache[arm].cost.toFixed(2)}`)
}
writeFileSync(join(here, COND ? `results-${COND}.json` : 'results.json'), JSON.stringify({ summary, typeCounts, perPrompt, cache, rows }, null, 1))
