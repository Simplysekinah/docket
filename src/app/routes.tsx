/**
 * URL structure: /:view/:requestId?
 *
 *   /inbox               the Inbox view, nothing selected
 *   /inbox/req_0042      the Inbox view with request req_0042 open
 *
 * The selected request lives in the URL (requirement K4), so every request has
 * its own link and the back and forward buttons work.
 */
import { Navigate, type RouteObject } from 'react-router'
import { AppShell } from './AppShell'
import { RouteError } from './RouteError'

export const routes: RouteObject[] = [
  {
    path: '/',
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/inbox" replace /> },
      { path: ':view/:requestId?', element: <AppShell /> },
    ],
  },
]
