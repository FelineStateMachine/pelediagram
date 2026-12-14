import { query } from '../db.js'
import { canMove } from './state.js'
import { reserve, release } from '../inventory/stock.js'
import { enqueue } from '../queue.js'

export async function createOrder(customerId, items) {
  const total = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0)
  const { rows } = await query('INSERT INTO orders (id, customer_id, total_cents) VALUES (gen_random_uuid(), $1, $2) RETURNING id', [customerId, total])
  const orderId = rows[0].id
  for (const i of items) await query('INSERT INTO order_items VALUES ($1, $2, $3, $4)', [orderId, i.productId, i.quantity, i.unitPriceCents])
  await reserve(orderId, items)
  await move(orderId, 'reserved')
  await enqueue('charge', orderId)
  return orderId
}

export async function move(orderId, to) {
  const { rows } = await query('SELECT status FROM orders WHERE id = $1', [orderId])
  if (!canMove(rows[0].status, to)) throw new Error(`cannot move ${rows[0].status} -> ${to}`)
  await query('UPDATE orders SET status = $2 WHERE id = $1', [orderId, to])
  if (to === 'cancelled') await release(orderId)
}
