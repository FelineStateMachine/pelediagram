// The record of runs. `runs.jsonl` is the copy kept with the repo, one run per
// line; `runs/` is where run.mjs writes new ones (ignored by git). Both are
// read, and a file in `runs/` wins over the line it repeats.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const ARMS = ['off', 'minimal', 'compact', 'triggers', 'tuned', 'full']

/**
 * A condition is everything about a run besides its arm and prompt. Runs
 * without one are the first pass: the CLI's default model (claude-fable-5-2
 * then), tools as each prompt says. A named condition fixes the model and
 * gives every prompt the default tools, so the guidance sits behind a prompt
 * the size of a real session's, about 20,000 tokens.
 */
export const CONDS = {
  opus: { model: 'claude-opus-5-5', tools: 'default' },
  fable: { model: 'claude-fable-5-2', tools: 'default' },
}

export const key = run => `${run.cond ?? ''}/${run.arm}/${run.id}-${run.rep}`

const read = (runs, dir) => {
  if (!existsSync(dir)) return
  for (const file of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const run = JSON.parse(readFileSync(join(dir, file), 'utf8'))
    runs.set(key(run), run)
  }
}

/** Every run on record, in a stable order: by condition, arm, then prompt id and repeat. */
export function loadRuns(here) {
  const runs = new Map()
  const jsonl = join(here, 'runs.jsonl')
  if (existsSync(jsonl)) {
    for (const line of readFileSync(jsonl, 'utf8').split('\n')) {
      if (line.trim() === '') continue
      const run = JSON.parse(line)
      runs.set(key(run), run)
    }
  }
  for (const arm of ARMS) {
    read(runs, join(here, 'runs', arm))
    for (const cond of Object.keys(CONDS)) read(runs, join(here, 'runs', cond, arm))
  }
  const conds = ['', ...Object.keys(CONDS)]
  const name = run => `${run.id}-${run.rep}`
  return [...runs.values()].sort(
    (a, b) =>
      conds.indexOf(a.cond ?? '') - conds.indexOf(b.cond ?? '') ||
      ARMS.indexOf(a.arm) - ARMS.indexOf(b.arm) ||
      (name(a) < name(b) ? -1 : name(a) > name(b) ? 1 : 0),
  )
}

/** Folds whatever is in `runs/` into `runs.jsonl`, so the kept copy is complete. */
export function saveRuns(here, runs) {
  writeFileSync(join(here, 'runs.jsonl'), runs.map(run => JSON.stringify(run)).join('\n') + '\n')
}
