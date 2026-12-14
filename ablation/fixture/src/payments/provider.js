// Thin client for the card processor. charge() can time out after the
// processor has already captured the money.
export async function charge(orderId, amountCents) {
  const res = await fetch(process.env.PAY_URL + '/charges', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ amount: amountCents, metadata: { orderId } }),
    signal: AbortSignal.timeout(5000),
  })
  if (!res.ok) throw new Error('charge failed: ' + res.status)
  return (await res.json()).id
}
