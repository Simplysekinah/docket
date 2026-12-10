import type { Category, RequestStatus, Urgency } from '../domain/values'
import { CATEGORY_LABELS, STATUS_LABELS, URGENCY_LABELS } from '../domain/values'

const base =
  'inline-flex items-center rounded-sm px-1.5 py-px text-xs font-medium whitespace-nowrap'

export function CategoryChip({ category }: { category: Category }) {
  return <span className={`${base} bg-surface text-fg-muted`}>{CATEGORY_LABELS[category]}</span>
}

const URGENCY_STYLES: Record<Urgency, string> = {
  urgent: 'bg-danger-soft text-danger',
  high: 'bg-warning-soft text-warning',
  normal: 'bg-surface text-fg-muted',
  low: 'bg-surface text-fg-muted',
}

export function UrgencyChip({ urgency }: { urgency: Urgency }) {
  return <span className={`${base} ${URGENCY_STYLES[urgency]}`}>{URGENCY_LABELS[urgency]}</span>
}

export function StatusChip({ status }: { status: RequestStatus }) {
  return (
    <span className={`${base} border border-border bg-raised text-fg`}>
      {STATUS_LABELS[status]}
    </span>
  )
}
