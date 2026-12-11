import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { SORT_ORDERS, type SortOrder } from '../../api/contract'
import { menuContentClass, menuItemClass, menuLabelClass } from '../../components/menuStyles'
import { SORT_LABELS } from './sort'

/** Newest, oldest or due soonest (requirement L4). */
export function SortMenu({
  sort,
  onChange,
}: {
  sort: SortOrder
  onChange: (sort: SortOrder) => void
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger
        aria-label={`Sort: ${SORT_LABELS[sort]}`}
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-sm text-fg-muted hover:bg-surface hover:text-fg data-[state=open]:bg-surface"
      >
        {SORT_LABELS[sort]}
        <span aria-hidden="true" className="text-xs">
          ▾
        </span>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={4} className={menuContentClass}>
          <DropdownMenu.Label className={menuLabelClass}>Sort by</DropdownMenu.Label>
          <DropdownMenu.RadioGroup
            value={sort}
            onValueChange={(value) => {
              const next = SORT_ORDERS.find((order) => order === value)
              if (next) onChange(next)
            }}
          >
            {SORT_ORDERS.map((order) => (
              <DropdownMenu.RadioItem key={order} value={order} className={menuItemClass}>
                <span
                  aria-hidden="true"
                  className={`size-3 rounded-full border ${
                    order === sort ? 'border-accent-solid bg-accent-solid' : 'border-border-input'
                  }`}
                />
                {SORT_LABELS[order]}
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
