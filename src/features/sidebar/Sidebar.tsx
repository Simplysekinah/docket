import { NavLink } from 'react-router'
import { useRequestList } from '../../api/hooks/queries'
import { ThemeToggle } from '../../components/ThemeToggle'
import { useUiStore } from '../../stores/uiStore'
import { VIEW_IDS, VIEWS, type ViewId } from '../inbox/views'

function UnreadCount({ viewId }: { viewId: ViewId }) {
  // Every view's list is fetched, so the counts are live and switching views is instant.
  const { data } = useRequestList(VIEWS[viewId].params)
  const unread = data?.items.filter((item) => item.isUnread).length ?? 0
  if (unread === 0) return null
  return (
    <span className="ml-auto rounded-sm bg-accent-soft px-1.5 text-xs font-semibold text-accent tabular-nums">
      {unread}
      <span className="sr-only"> unread</span>
    </span>
  )
}

export function Sidebar({ activeViewId }: { activeViewId: ViewId }) {
  const collapsed = useUiStore((state) => state.sidebarCollapsed)
  const toggleSidebar = useUiStore((state) => state.toggleSidebar)

  return (
    <nav
      aria-label="Views"
      className={`hidden shrink-0 flex-col gap-4 border-r border-border bg-surface p-3 lg:flex ${collapsed ? 'w-14' : 'w-[220px]'}`}
    >
      <div className="flex items-center justify-between gap-2">
        {!collapsed && <span className="px-2 text-lg font-semibold">Docket</span>}
        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="rounded-md px-2 py-1 text-fg-muted hover:bg-raised hover:text-fg"
        >
          <span aria-hidden="true">{collapsed ? '»' : '«'}</span>
        </button>
      </div>

      <ul className="flex flex-col gap-0.5">
        {VIEW_IDS.map((id) => (
          <li key={id}>
            <NavLink
              to={{ pathname: `/${id}` }}
              aria-current={id === activeViewId ? 'page' : undefined}
              title={collapsed ? VIEWS[id].label : undefined}
              className={`flex items-center gap-2 rounded-md px-2 py-1.5 ${
                id === activeViewId
                  ? 'bg-accent-soft font-medium text-accent'
                  : 'text-fg-muted hover:bg-raised hover:text-fg'
              }`}
            >
              {collapsed ? (
                <span aria-hidden="true" className="w-full text-center font-semibold">
                  {VIEWS[id].label[0]}
                </span>
              ) : (
                VIEWS[id].label
              )}
              {collapsed && <span className="sr-only">{VIEWS[id].label}</span>}
              {!collapsed && <UnreadCount viewId={id} />}
            </NavLink>
          </li>
        ))}
      </ul>

      {!collapsed && (
        <div className="mt-auto">
          <ThemeToggle />
        </div>
      )}
    </nav>
  )
}
