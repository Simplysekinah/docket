/**
 * Unsent replies, saved per request so they survive switching requests and
 * reloading the page (requirement A3). Stored as the editor's HTML in
 * localStorage; the editor parses it back through its own schema, so only
 * the formatting it supports can come back.
 */
const PREFIX = 'docket-reply:'

function storage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** True when the HTML has no visible text, e.g. "<p></p>". */
export function isBlankHtml(html: string): boolean {
  return (
    html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .trim() === ''
  )
}

export function loadReply(requestId: string): string | undefined {
  return storage()?.getItem(PREFIX + requestId) ?? undefined
}

export function hasSavedReply(requestId: string): boolean {
  return loadReply(requestId) !== undefined
}

/** Save the reply, or forget it when it is blank. */
export function saveReply(requestId: string, html: string): void {
  try {
    if (isBlankHtml(html)) storage()?.removeItem(PREFIX + requestId)
    else storage()?.setItem(PREFIX + requestId, html)
  } catch {
    // A full or blocked storage only means the reply is not kept across visits.
  }
}

export function clearReply(requestId: string): void {
  storage()?.removeItem(PREFIX + requestId)
}
