import { claim, finish, retry } from './queue.js'
import { chargeOrder } from './payments/charge.js'
import { ship } from './shipping.js'
import { move } from './orders/service.js'

const HANDLERS = { charge: chargeOrder, ship }

for (;;) {
  const job = await claim()
  if (!job) { await new Promise(r => setTimeout(r, 1000)); continue }
  try {
    await HANDLERS[job.kind](job.order_id)
    await finish(job.id)
  } catch (err) {
    if (job.attempts >= 4) {
      if (job.kind === 'charge') await move(job.order_id, 'payment_failed')
      await finish(job.id)
    } else {
      await retry(job.id, job.attempts + 1)
    }
  }
}
