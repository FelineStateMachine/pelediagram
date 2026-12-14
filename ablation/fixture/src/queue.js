import { query } from './db.js'
export const enqueue = (kind, orderId) => query('INSERT INTO jobs (kind, order_id) VALUES ($1, $2)', [kind, orderId])
export async function claim() {
  const { rows } = await query('SELECT * FROM jobs WHERE done = false AND run_at <= now() ORDER BY id LIMIT 1')
  return rows[0]
}
export const finish = id => query('UPDATE jobs SET done = true WHERE id = $1', [id])
export const retry = (id, attempts) => query("UPDATE jobs SET attempts = $2, run_at = now() + ($2 * interval '30 seconds') WHERE id = $1", [id, attempts])
