import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import type { ReactNode } from 'react'
import type { RequestPatch } from '../../api/contract'
import { useUpdateRequest } from '../../api/hooks/mutations'
import { usePeople } from '../../api/hooks/queries'
import { CategoryChip, StatusChip, UrgencyChip } from '../../components/Chips'
import { menuContentClass, menuItemClass, menuLabelClass } from '../../components/menuStyles'
import type { LegalRequest, Person } from '../../domain/schemas'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  REQUEST_STATUSES,
  STATUS_LABELS,
  URGENCIES,
  URGENCY_LABELS,
} from '../../domain/values'
import { formatFullTime } from '../../lib/format'

/** Radix radio values cannot be empty or null, so "no assignee" gets its own value. */
const UNASSIGNED = 'unassigned'

interface Option {
  value: string
  label: string
}

interface FieldProps {
  label: string
  /** What the menu does, read out by screen readers, e.g. "Change status, now New". */
  current: string
  display: ReactNode
  value: string
  options: readonly Option[]
  onChange: (value: string) => void
}

/** A metadata value that opens a menu to change it (requirement D2). */
function EditableField({ label, current, display, value, options, onChange }: FieldProps) {
  return (
    <div className="flex items-center gap-1.5">
      <dt className="text-fg-muted">{label}</dt>
      <dd>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            aria-label={`Change ${label.toLowerCase()}, now ${current}`}
            className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 hover:bg-surface data-[state=open]:bg-surface"
          >
            {display}
            <span aria-hidden="true" className="text-xs text-fg-muted">
              ▾
            </span>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="start" sideOffset={4} className={menuContentClass}>
              <DropdownMenu.Label className={menuLabelClass}>{label}</DropdownMenu.Label>
              <DropdownMenu.RadioGroup
                value={value}
                onValueChange={(next) => {
                  if (next !== value) onChange(next)
                }}
              >
                {options.map((option) => (
                  <DropdownMenu.RadioItem
                    key={option.value}
                    value={option.value}
                    className={menuItemClass}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-3 rounded-full border ${
                        option.value === value
                          ? 'border-accent-solid bg-accent-solid'
                          : 'border-border-input'
                      }`}
                    />
                    {option.label}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </dd>
    </div>
  )
}

const toOptions = <T extends string>(values: readonly T[], labels: Record<T, string>) =>
  values.map((value) => ({ value, label: labels[value] }))

const STATUS_OPTIONS = toOptions(REQUEST_STATUSES, STATUS_LABELS)
const CATEGORY_OPTIONS = toOptions(CATEGORIES, CATEGORY_LABELS)
const URGENCY_OPTIONS = toOptions(URGENCIES, URGENCY_LABELS)

const FIELD_NAMES: Record<keyof RequestPatch, string> = {
  status: 'status',
  assigneeId: 'assignee',
  category: 'category',
  urgency: 'urgency',
  dueAt: 'due time',
  isUnread: 'read state',
  tags: 'tags',
}

/**
 * Status, category, urgency and assignee, each editable in place. A change
 * shows at once (optimistic) and rolls back with a message if the save fails.
 */
export function EditableMetadata({
  request,
  assignee,
}: {
  request: LegalRequest
  assignee: Person | undefined
}) {
  const { data: people } = usePeople()
  // The failure message comes from the mutation's own state, which is reliable
  // across re-renders, rather than from a per-call onError callback.
  const mutation = useUpdateRequest()
  const failedPatch = mutation.isError ? mutation.variables?.patch : undefined
  const failure = failedPatch
    ? `Couldn’t save the ${(Object.keys(failedPatch) as (keyof RequestPatch)[])
        .map((field) => FIELD_NAMES[field])
        .join(' and ')} change, so it was undone. Try again.`
    : null

  const lawyers = people?.filter((person) => person.role === 'lawyer') ?? []
  const assigneeOptions: Option[] = [
    { value: UNASSIGNED, label: 'Unassigned' },
    ...lawyers.map((lawyer) => ({ value: lawyer.id, label: lawyer.name })),
  ]

  function save(patch: RequestPatch) {
    mutation.mutate({ id: request.id, patch })
  }

  // Values come from fixed option lists, so the lookups below only narrow types.
  const pick = <T extends string>(values: readonly T[], value: string) =>
    values.find((candidate) => candidate === value)

  return (
    <div className="flex flex-col gap-2">
      <dl className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <EditableField
          label="Status"
          current={STATUS_LABELS[request.status]}
          display={<StatusChip status={request.status} />}
          value={request.status}
          options={STATUS_OPTIONS}
          onChange={(value) => {
            const status = pick(REQUEST_STATUSES, value)
            if (status) save({ status })
          }}
        />
        <EditableField
          label="Category"
          current={CATEGORY_LABELS[request.category]}
          display={<CategoryChip category={request.category} />}
          value={request.category}
          options={CATEGORY_OPTIONS}
          onChange={(value) => {
            const category = pick(CATEGORIES, value)
            if (category) save({ category })
          }}
        />
        <EditableField
          label="Urgency"
          current={URGENCY_LABELS[request.urgency]}
          display={<UrgencyChip urgency={request.urgency} />}
          value={request.urgency}
          options={URGENCY_OPTIONS}
          onChange={(value) => {
            const urgency = pick(URGENCIES, value)
            if (urgency) save({ urgency })
          }}
        />
        <EditableField
          label="Assignee"
          current={assignee?.name ?? 'Unassigned'}
          display={<span>{assignee?.name ?? 'Unassigned'}</span>}
          value={request.assigneeId ?? UNASSIGNED}
          options={assigneeOptions}
          onChange={(value) => save({ assigneeId: value === UNASSIGNED ? null : value })}
        />
        <div className="flex items-center gap-1.5">
          <dt className="text-fg-muted">Due</dt>
          <dd>
            <time dateTime={request.dueAt}>{formatFullTime(request.dueAt)}</time>
          </dd>
        </div>
      </dl>
      {failure && (
        <p
          role="alert"
          className="flex items-center gap-3 rounded-md border border-danger/40 bg-danger-soft px-3 py-1.5 text-sm text-danger"
        >
          {failure}
          <button
            type="button"
            onClick={() => mutation.reset()}
            className="ml-auto rounded-sm px-1 underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </p>
      )}
    </div>
  )
}
