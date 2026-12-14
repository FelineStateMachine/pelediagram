import http from 'node:http'
import { createOrder, move } from './orders/service.js'
http.createServer(async (req, res) => {
  const body = await new Promise(r => { let d = ''; req.on('data', c => (d += c)); req.on('end', () => r(d ? JSON.parse(d) : {})) })
  if (req.method === 'POST' && req.url === '/orders') return res.end(JSON.stringify({ id: await createOrder(body.customerId, body.items) }))
  const cancel = /^\/orders\/([^/]+)\/cancel$/.exec(req.url)
  if (req.method === 'POST' && cancel) { await move(cancel[1], 'cancelled'); return res.end('{}') }
  res.statusCode = 404; res.end()
}).listen(3000)
