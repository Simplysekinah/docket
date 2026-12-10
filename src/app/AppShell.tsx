import { useParams } from 'react-router'
import { DraftPane } from '../features/draft/DraftPane'
import { RequestDetailPane } from '../features/detail/RequestDetailPane'
import { RequestListPane } from '../features/inbox/RequestListPane'
import { isViewId, VIEWS } from '../features/inbox/views'
import { Sidebar } from '../features/sidebar/Sidebar'
import { ErrorScreen } from './RouteError'

/**
 * The main screen: sidebar, request list, request detail and the AI pane.
 * Pane widths follow the PRD; resizing and the tablet and phone layouts come later.
 */
export function AppShell() {
  const { view: viewId, requestId } = useParams()
  if (!isViewId(viewId)) return <ErrorScreen title="Page not found" />
  const view = VIEWS[viewId]

  return (
    <div className="flex h-dvh flex-col">
      <a
        href="#request-list"
        className="sr-only rounded-md bg-raised px-3 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
      >
        Skip to request list
      </a>
      <div className="flex min-h-0 flex-1">
        <Sidebar activeViewId={view.id} />
        <main className="flex min-w-0 flex-1">
          <RequestListPane view={view} selectedId={requestId} />
          <RequestDetailPane requestId={requestId} viewId={view.id} />
        </main>
        <DraftPane requestId={requestId} />
      </div>
      <footer className="flex flex-wrap justify-between gap-2 border-t border-border bg-surface px-4 py-1.5 text-xs text-fg-muted">
        <span>Demo data, not legal advice. All people and companies are fictional.</span>
        <span>
          Inspired by Neomatter (YC Fall 2026). Docket is an independent portfolio project.
        </span>
      </footer>
    </div>
  )
}
