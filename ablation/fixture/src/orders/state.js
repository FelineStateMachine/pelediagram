// Order lifecycle. A transition not listed here is rejected.
export const TRANSITIONS = {
  pending: ['reserved', 'cancelled'],
  reserved: ['paid', 'payment_failed', 'cancelled'],
  payment_failed: ['reserved', 'cancelled'],
  paid: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
}
export function canMove(from, to) {
  return (TRANSITIONS[from] ?? []).includes(to)
}
