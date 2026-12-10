/**
 * The sidebar views (requirement L5). Each view is a saved filter, and its id
 * is the first segment of the URL: /inbox, /mine/req_0042 and so on.
 */
import type { RequestListParams } from '../../api/contract'
import { CURRENT_USER_ID } from '../../mocks/seed/people'

export const VIEW_IDS = ['inbox', 'mine', 'unassigned', 'waiting', 'done'] as const
export type ViewId = (typeof VIEW_IDS)[number]

export interface InboxView {
  id: ViewId
  label: string
  params: RequestListParams
  emptyMessage: string
}

export const VIEWS: Record<ViewId, InboxView> = {
  inbox: {
    id: 'inbox',
    label: 'Inbox',
    params: { status: ['new', 'in_progress'] },
    emptyMessage: 'Inbox zero. Nothing needs a reply right now.',
  },
  mine: {
    id: 'mine',
    label: 'Assigned to me',
    params: { status: ['new', 'in_progress', 'waiting'], assignee: CURRENT_USER_ID },
    emptyMessage: 'Nothing is assigned to you.',
  },
  unassigned: {
    id: 'unassigned',
    label: 'Unassigned',
    params: { status: ['new', 'in_progress', 'waiting'], assignee: 'unassigned' },
    emptyMessage: 'Every open request has an owner.',
  },
  waiting: {
    id: 'waiting',
    label: 'Waiting on requester',
    params: { status: ['waiting'] },
    emptyMessage: 'No requests are waiting on a requester.',
  },
  done: {
    id: 'done',
    label: 'Done',
    params: { status: ['replied', 'done'] },
    emptyMessage: 'Nothing has been closed yet.',
  },
}

export function isViewId(value: string | undefined): value is ViewId {
  return VIEW_IDS.some((id) => id === value)
}
