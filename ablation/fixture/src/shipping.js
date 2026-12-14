import { query } from './db.js'
import { move } from './orders/service.js'
export async function ship(orderId) {
  await query("INSERT INTO shipments (id, order_id, carrier) VALUES (gen_random_uuid(), $1, 'ups')", [orderId])
  await move(orderId, 'shipped')
}
