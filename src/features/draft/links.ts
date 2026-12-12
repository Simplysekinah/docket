/**
 * Turn what was typed into a safe link address, or undefined. Bare domains
 * get https://; only web and email links are allowed.
 */
export function normaliseLink(raw: string): string | undefined {
  const value = raw.trim()
  if (!value) return undefined
  const withProtocol = /^[a-z][a-z\d+.-]*:/i.test(value)
    ? value
    : value.includes('@') && !value.includes('/')
      ? `mailto:${value}`
      : `https://${value}`
  try {
    const url = new URL(withProtocol)
    if (!['http:', 'https:', 'mailto:'].includes(url.protocol)) return undefined
    if (url.protocol !== 'mailto:' && !url.hostname.includes('.')) return undefined
    return url.href
  } catch {
    return undefined
  }
}
