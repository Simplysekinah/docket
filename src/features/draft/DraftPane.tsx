/**
 * The right pane, where the AI draft and the reply editor will live
 * (requirements A1 to A7, next milestone). For now it marks the space.
 */
export function DraftPane({ requestId }: { requestId?: string }) {
  return (
    <aside
      aria-labelledby="draft-pane-heading"
      className="hidden w-[420px] shrink-0 flex-col gap-3 border-l border-border bg-surface p-4 xl:flex"
    >
      <h2 id="draft-pane-heading" className="text-lg font-semibold">
        AI draft
      </h2>
      <p className="text-fg-muted">
        {requestId
          ? 'A streamed AI draft and the reply editor will appear here.'
          : 'Open a request to see its AI draft.'}
      </p>
    </aside>
  )
}
