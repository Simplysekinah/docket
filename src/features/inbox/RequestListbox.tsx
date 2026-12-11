/**
 * The virtualised request list (requirements L1 and L2).
 *
 * Only the rows near the viewport are in the DOM, so 1,000 requests scroll as
 * smoothly as 10. Rows have a fixed height, which keeps scrolling stable and
 * makes the maths exact.
 *
 * Accessibility: it is a listbox. Focus stays on the listbox itself and
 * aria-activedescendant points at the active row. A roving tabindex would put
 * focus on a row element, and a virtualised row can unmount when it scrolls
 * out of view, which would drop focus to the page. aria-setsize and
 * aria-posinset tell screen readers the true size, since most rows are absent.
 *
 * Keys: arrows, Home, End, Page Up and Page Down move the active row;
 * Enter or Space opens it; j and k move and open in one step.
 */
import { useVirtualizer } from '@tanstack/react-virtual'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CategoryChip, UrgencyChip } from '../../components/Chips'
import type { LegalRequest, Person } from '../../domain/schemas'
import { formatFullTime, formatListTime, previewText } from '../../lib/format'

const ROW_HEIGHT = 112

const optionId = (requestId: string) => `request-option-${requestId}`

interface RequestListboxProps {
  items: LegalRequest[]
  peopleById: Map<string, Person> | undefined
  selectedId: string | undefined
  label: string
  /** keepFocus: true when opened with j or k, so focus stays in the list. */
  onOpen: (requestId: string, options: { keepFocus: boolean }) => void
}

export function RequestListbox({
  items,
  peopleById,
  selectedId,
  label,
  onOpen,
}: RequestListboxProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  // This project does not use the React Compiler, so its warning about
  // useVirtualizer returning unmemoisable functions does not apply.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 6,
    getItemKey: (index) => items[index]?.id ?? index,
  })

  // The active row is tracked by id, so it survives the list changing under it.
  const [activeId, setActiveId] = useState<string | undefined>(selectedId)
  const [previousSelectedId, setPreviousSelectedId] = useState(selectedId)
  if (selectedId !== previousSelectedId) {
    // Opening a request elsewhere (a link, back button) moves the active row to it.
    setPreviousSelectedId(selectedId)
    if (selectedId) setActiveId(selectedId)
  }

  const foundIndex = activeId ? items.findIndex((item) => item.id === activeId) : -1
  const activeIndex = foundIndex === -1 ? 0 : foundIndex
  const activeItem = items[activeIndex]

  // Key handlers read the latest index from a ref, not from this render, so two
  // keypresses that arrive before React re-renders still move two rows.
  const activeIndexRef = useRef(activeIndex)
  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  useEffect(() => {
    if (items.length > 0) virtualizer.scrollToIndex(activeIndex, { align: 'auto' })
  }, [activeIndex, items.length, virtualizer])

  function moveTo(index: number): LegalRequest | undefined {
    const clamped = Math.min(Math.max(index, 0), items.length - 1)
    const item = items[clamped]
    if (item) {
      activeIndexRef.current = clamped
      setActiveId(item.id)
    }
    return item
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || items.length === 0) return
    const pageSize = Math.max(1, Math.floor((scrollRef.current?.clientHeight ?? 0) / ROW_HEIGHT))
    const current = activeIndexRef.current
    const currentItem = items[current]
    let handled = true

    switch (event.key) {
      case 'ArrowDown':
        moveTo(current + 1)
        break
      case 'ArrowUp':
        moveTo(current - 1)
        break
      case 'PageDown':
        moveTo(current + pageSize)
        break
      case 'PageUp':
        moveTo(current - pageSize)
        break
      case 'Home':
        moveTo(0)
        break
      case 'End':
        moveTo(items.length - 1)
        break
      case 'Enter':
      case ' ':
        if (currentItem) onOpen(currentItem.id, { keepFocus: false })
        break
      case 'j':
      case 'k': {
        // With nothing open yet, j opens the active row instead of skipping it.
        const step = event.key === 'j' ? 1 : -1
        const next = selectedId ? moveTo(current + step) : currentItem
        if (next) onOpen(next.id, { keepFocus: true })
        break
      }
      default:
        handled = false
    }
    if (handled) event.preventDefault()
  }

  return (
    // A native <select> cannot hold rich, virtualised rows, so this is an ARIA listbox.
    <div
      ref={scrollRef}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="listbox"
      aria-label={label}
      tabIndex={0}
      aria-activedescendant={activeItem ? optionId(activeItem.id) : undefined}
      onKeyDown={handleKeyDown}
      className="group min-h-0 flex-1 overflow-y-auto outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset"
    >
      <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const request = items[virtualRow.index]
          if (!request) return null
          return (
            <RequestOption
              key={virtualRow.key}
              request={request}
              requester={peopleById?.get(request.requesterId)}
              position={virtualRow.index + 1}
              setSize={items.length}
              top={virtualRow.start}
              selected={request.id === selectedId}
              active={request.id === activeItem?.id}
              onClick={() => {
                setActiveId(request.id)
                onOpen(request.id, { keepFocus: false })
              }}
            />
          )
        })}
      </div>
    </div>
  )
}

function RequestOption({
  request,
  requester,
  position,
  setSize,
  top,
  selected,
  active,
  onClick,
}: {
  request: LegalRequest
  requester: Person | undefined
  position: number
  setSize: number
  top: number
  selected: boolean
  active: boolean
  onClick: () => void
}) {
  const strong = request.isUnread ? 'font-semibold' : ''
  return (
    // Options are not focusable and need no key handlers: the listbox owns focus
    // and keys, and points at the active option with aria-activedescendant.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="option"
      id={optionId(request.id)}
      aria-selected={selected}
      aria-posinset={position}
      aria-setsize={setSize}
      data-active={active || undefined}
      onClick={onClick}
      style={{ height: ROW_HEIGHT, transform: `translateY(${top}px)` }}
      className={`absolute top-0 left-0 flex w-full cursor-pointer flex-col justify-center gap-1 border-b border-border px-4 group-focus:data-active:ring-2 group-focus:data-active:ring-accent group-focus:data-active:ring-inset ${
        selected ? 'bg-accent-soft' : 'hover:bg-surface'
      }`}
    >
      <span className="flex items-center gap-2">
        {request.isUnread && (
          <span className="size-2 shrink-0 rounded-full bg-accent-solid">
            <span className="sr-only">Unread</span>
          </span>
        )}
        <span className={`truncate ${strong}`}>{requester?.name ?? 'Unknown sender'}</span>
        <time
          dateTime={request.receivedAt}
          title={formatFullTime(request.receivedAt)}
          className="ml-auto shrink-0 text-xs text-fg-muted tabular-nums"
        >
          {formatListTime(request.receivedAt)}
        </time>
      </span>
      <span className={`truncate ${strong}`}>{request.subject}</span>
      <span className="truncate text-sm text-fg-muted">{previewText(request.body)}</span>
      <span className="flex gap-1.5">
        <CategoryChip category={request.category} />
        <UrgencyChip urgency={request.urgency} />
      </span>
    </div>
  )
}
