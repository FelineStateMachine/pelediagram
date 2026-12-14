import { query } from '../db.js'
export async function reserve(orderId, items) {
  for (const i of items) {
    const res = await query('UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2', [i.productId, i.quantity])
    if (res.rowCount === 0) throw new Error(`out of stock: ${i.productId}`)
  }
}
export async function release(orderId) {
  await query('UPDATE products p SET stock = stock + oi.quantity FROM order_items oi WHERE oi.order_id = $1 AND oi.product_id = p.id', [orderId])
}
