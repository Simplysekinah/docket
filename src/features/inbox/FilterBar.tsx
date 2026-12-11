import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { usePeople } from '../../api/hooks/queries'
import {
  CATEGORIES,
  CATEGORY_LABELS,
  STATUS_LABELS,
  URGENCIES,
  URGENCY_LABELS,
} from '../../domain/values'
import {
  canFilterAssignee,
  countActiveFilters,
  statusOptions,
  type ListFilters,
  type MultiFilterKey,
} from './filters'
import type { InboxView } from './views'

interface FilterBarProps {
  view: InboxView
  filters: ListFilters
  onChange: (update: (current: ListFilters) => ListFilters) => void
  onClear: () => void
}

const triggerClass =
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-sm whitespace-nowrap hover:bg-surface data-[state=open]:bg-surface'
const contentClass =
  'z-50 min-w-48 rounded-md border border-border bg-raised p-1 shadow-popover outline-none'
const itemClass =
  'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1 text-sm outline-none select-none data-highlighted:bg-accent-soft data-highlighted:text-accent'

function Check({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex size-4 items-center justify-center rounded-sm border ${
        checked ? 'border-accent-solid bg-accent-solid text-on-accent' : 'border-border-input'
      }`}
    >
      {checked && (
        <svg viewBox="0 0 16 16" className="size-3" fill="none">
          <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}
    </span>
  )
}

/** "Category", "Category: NDA" or "Category: NDA +2". */
function summary(label: string, selected: string[]): string {
  if (selected.length === 0) return label
  const [first, ...rest] = selected
  return rest.length > 0 ? `${label}: ${first} +${rest.length}` : `${label}: ${first}`
}

function MultiSelectMenu<T extends string>({
  label,
  filterKey,
  options,
  labels,
  selected,
  onChange,
}: {
  label: string
  filterKey: MultiFilterKey
  options: readonly T[]
  labels: Record<T, string>
  selected: readonly string[]
  onChange: FilterBarProps['onChange']
}) {
  const active = selected.length > 0
  const selectedLabels = options.filter((option) => selected.includes(option)).map((o) => labels[o])

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={`${triggerClass} ${active ? 'border-accent text-accent' : 'border-border-strong text-fg'}`}
      >
        {summary(label, selectedLabels)}
        <span aria-hidden="true" className="text-xs">
          ▾
        </span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={4} className={contentClass}>
          <DropdownMenu.Label className="px-2 py-1 text-xs font-medium text-fg-muted">
            {label}
          </DropdownMenu.Label>
          {options.map((option) => {
            const checked = selected.includes(option)
            return (
              <DropdownMenu.CheckboxItem
                key={option}
                checked={checked}
                // Keep the menu open so several values can be picked in a row.
                onSelect={(event) => event.preventDefault()}
                onCheckedChange={(isChecked) =>
                  onChange((current) => ({
                    ...current,
                    [filterKey]: isChecked
                      ? [...current[filterKey], option]
                      : current[filterKey].filter((value) => value !== option),
                  }))
                }
                className={itemClass}
              >
                <Check checked={checked} />
                {labels[option]}
              </DropdownMenu.CheckboxItem>
            )
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function AssigneeMenu({
  value,
  onChange,
}: {
  value: string | undefined
  onChange: FilterBarProps['onChange']
}) {
  const { data: people } = usePeople()
  const lawyers = people?.filter((person) => person.role === 'lawyer') ?? []
  const options = [
    { id: '', label: 'Anyone' },
    { id: 'unassigned', label: 'Unassigned' },
    ...lawyers.map((lawyer) => ({ id: lawyer.id, label: lawyer.name })),
  ]
  const current = options.find((option) => option.id === (value ?? ''))
  const active = Boolean(value)

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        className={`${triggerClass} ${active ? 'border-accent text-accent' : 'border-border-strong text-fg'}`}
      >
        {active ? `Assignee: ${current?.label ?? 'Unknown'}` : 'Assignee'}
        <span aria-hidden="true" className="text-xs">
          ▾
        </span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="start" sideOffset={4} className={contentClass}>
          <DropdownMenu.Label className="px-2 py-1 text-xs font-medium text-fg-muted">
            Assignee
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={value ?? ''}
            onValueChange={(next) =>
              onChange((filters) => ({ ...filters, assignee: next || undefined }))
            }
          >
            {options.map((option) => (
              <DropdownMenu.RadioItem key={option.id} value={option.id} className={itemClass}>
                <span
                  aria-hidden="true"
                  className={`size-3 rounded-full border ${
                    option.id === (value ?? '')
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
  )
}

/** Filter menus for the request list, with a count and a clear button. */
export function FilterBar({ view, filters, onChange, onClear }: FilterBarProps) {
  const statuses = statusOptions(view)
  const activeCount = countActiveFilters(filters)

  return (
    <fieldset className="flex min-w-0 flex-wrap items-center gap-1.5 border-b border-border px-4 py-2">
      <legend className="sr-only">Filters</legend>
      {statuses.length > 1 && (
        <MultiSelectMenu
          label="Status"
          filterKey="status"
          options={statuses}
          labels={STATUS_LABELS}
          selected={filters.status}
          onChange={onChange}
        />
      )}
      <MultiSelectMenu
        label="Category"
        filterKey="category"
        options={CATEGORIES}
        labels={CATEGORY_LABELS}
        selected={filters.category}
        onChange={onChange}
      />
      <MultiSelectMenu
        label="Urgency"
        filterKey="urgency"
        options={URGENCIES}
        labels={URGENCY_LABELS}
        selected={filters.urgency}
        onChange={onChange}
      />
      {canFilterAssignee(view) && <AssigneeMenu value={filters.assignee} onChange={onChange} />}
      {activeCount > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="ml-auto rounded-md px-2 py-0.5 text-sm text-accent underline-offset-2 hover:underline"
        >
          Clear filters
          <span className="sr-only"> ({activeCount} active)</span>
        </button>
      )}
    </fieldset>
  )
}
