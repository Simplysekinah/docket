import { isApiError } from '../api/client'

/** An error message with a Retry button. Uses the API's own explanation when there is one. */
export function RetryCard({
  error,
  onRetry,
  title = 'Couldn’t load this',
}: {
  error: unknown
  onRetry: () => void
  title?: string
}) {
  const message = isApiError(error) ? error.message : 'Something unexpected went wrong.'
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-2 rounded-md border border-danger/40 bg-danger-soft p-3"
    >
      <p className="font-medium text-danger">{title}</p>
      <p className="text-sm text-fg">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-md border border-border-strong bg-raised px-3 py-1 text-sm font-medium hover:bg-surface"
      >
        Retry
      </button>
    </div>
  )
}
