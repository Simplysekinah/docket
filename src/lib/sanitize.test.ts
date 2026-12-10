// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from './sanitize'

describe('sanitizeHtml', () => {
  it('keeps simple formatting', () => {
    expect(sanitizeHtml('<p>Hi <strong>Ada</strong><br>Thanks</p>')).toBe(
      '<p>Hi <strong>Ada</strong><br>Thanks</p>',
    )
  })

  it('removes scripts, event handlers and images', () => {
    const dirty = '<p onclick="steal()">Hi</p><script>steal()</script><img src=x onerror=steal()>'
    expect(sanitizeHtml(dirty)).toBe('<p>Hi</p>')
  })

  it('drops javascript: links and opens safe links in a new tab', () => {
    expect(sanitizeHtml('<a href="javascript:steal()">x</a>')).toBe(
      '<a target="_blank" rel="noopener noreferrer">x</a>',
    )
    expect(sanitizeHtml('<a href="https://example.com">x</a>')).toBe(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer">x</a>',
    )
  })
})
