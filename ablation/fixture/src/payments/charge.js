import { query } from '../db.js'
import { charge } from './provider.js'
import { move } from '../orders/service.js'
import { enqueue } from '../queue.js'

export async function chargeOrder(orderId) {
  const { rows } = await query('SELECT total_cents FROM orders WHERE id = $1', [orderId])
  const ref = await charge(orderId, rows[0].total_cents)
  await query("INSERT INTO payments (id, order_id, provider_ref, amount_cents, status) VALUES (gen_random_uuid(), $1, $2, $3, 'captured')", [orderId, ref, rows[0].total_cents])
  await move(orderId, 'paid')
  await enqueue('ship', orderId)
}
