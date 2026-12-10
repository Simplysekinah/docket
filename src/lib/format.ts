/**
 * Date and number formatting for display. Dates arrive as ISO strings and are
 * shown in the viewer's own time zone.
 */

const DAY = 24 * 60 * 60 * 1000

const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' })
const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const dayMonthFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const fullFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

function startOfDay(time: number): number {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  return date.getTime()
}

/**
 * Compact time for list rows: "09:25" today, "Yesterday", "Mon" this week,
 * then "12 Nov".
 */
export function formatListTime(iso: string, now: Date = new Date()): string {
  const time = Date.parse(iso)
  const today = startOfDay(now.getTime())
  if (time >= today) return timeFormat.format(time)
  if (time >= today - DAY) return 'Yesterday'
  if (time >= today - 6 * DAY) return weekdayFormat.format(time)
  return dayMonthFormat.format(time)
}

/** Full date and time, for tooltips and the thread: "Wed, 9 Dec 2026, 09:25". */
export function formatFullTime(iso: string): string {
  return fullFormat.format(Date.parse(iso))
}

/** "Ada Okafor" to "AO". */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

/** One-line preview of a message body. */
export function previewText(body: string, maxLength = 140): string {
  const flat = body.replace(/\s+/g, ' ').trim()
  return flat.length > maxLength ? `${flat.slice(0, maxLength - 1).trimEnd()}…` : flat
}
