import { RESPONSE_DEADLINE_HOURS, type Urgency } from './values'

const HOUR_MS = 60 * 60 * 1000

/**
 * The response deadline for a request: received time plus the urgency's
 * deadline. Counted in clock hours, not business hours, to keep the demo simple.
 */
export function computeDueAt(receivedAt: string, urgency: Urgency): string {
  const received = Date.parse(receivedAt)
  if (Number.isNaN(received)) {
    throw new RangeError(`Invalid receivedAt: ${receivedAt}`)
  }
  return new Date(received + RESPONSE_DEADLINE_HOURS[urgency] * HOUR_MS).toISOString()
}
