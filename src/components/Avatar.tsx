import type { Person } from '../domain/schemas'
import { initials } from '../lib/format'

const SIZES = { sm: 'size-6 text-[10px]', md: 'size-8 text-xs' } as const

/** Initials on the person's colour. Decorative: the name is always shown beside it. */
export function Avatar({
  person,
  size = 'md',
}: {
  person: Person | undefined
  size?: keyof typeof SIZES
}) {
  return (
    <span
      aria-hidden="true"
      className={`text-white inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${SIZES[size]}`}
      style={{ backgroundColor: person?.avatarColour ?? '#5c5c57' }}
    >
      {person ? initials(person.name) : '?'}
    </span>
  )
}
