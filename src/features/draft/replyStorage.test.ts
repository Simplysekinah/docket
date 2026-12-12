// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { clearReply, hasSavedReply, isBlankHtml, loadReply, saveReply } from './replyStorage'

beforeEach(() => localStorage.clear())

describe('replyStorage', () => {
  it('saves, loads and clears a reply per request', () => {
    saveReply('req_0001', '<p>Hi <strong>Ada</strong></p>')
    expect(loadReply('req_0001')).toBe('<p>Hi <strong>Ada</strong></p>')
    expect(hasSavedReply('req_0002')).toBe(false)
    clearReply('req_0001')
    expect(hasSavedReply('req_0001')).toBe(false)
  })

  it('forgets a reply that becomes blank', () => {
    saveReply('req_0001', '<p>Hi</p>')
    saveReply('req_0001', '<p></p>')
    expect(hasSavedReply('req_0001')).toBe(false)
  })

  it('treats markup without text as blank', () => {
    expect(isBlankHtml('<p></p><ul><li><p>&nbsp;</p></li></ul>')).toBe(true)
    expect(isBlankHtml('<p>x</p>')).toBe(false)
  })
})
