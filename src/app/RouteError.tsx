import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

/** Shown when a route throws or does not exist. */
export function RouteError() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  return <ErrorScreen title={notFound ? 'Page not found' : 'Something went wrong'} />
}

export function ErrorScreen({ title }: { title: string }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-fg-muted">The page you were looking for isn’t here.</p>
      <Link
        to="/inbox"
        className="rounded-md bg-accent-solid px-4 py-2 font-medium text-on-accent hover:bg-accent-solid-hover"
      >
        Go to the inbox
      </Link>
    </main>
  )
}
