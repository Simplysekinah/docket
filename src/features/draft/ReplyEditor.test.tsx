// @vitest-environment jsdom
import type { Editor } from '@tiptap/react'
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { normaliseLink } from './links'
import { ReplyEditor } from './ReplyEditor'
import { loadReply, saveReply } from './replyStorage'

beforeEach(() => localStorage.clear())

describe('normaliseLink', () => {
  it('adds https to bare domains and mailto to emails', () => {
    expect(normaliseLink('larinde.example/legal')).toBe('https://larinde.example/legal')
    expect(normaliseLink('ada@larinde.example')).toBe('mailto:ada@larinde.example')
    expect(normaliseLink('http://larinde.example')).toBe('http://larinde.example/')
  })

  it('refuses unsafe or meaningless addresses', () => {
    expect(normaliseLink('javascript:alert(1)')).toBeUndefined()
    expect(normaliseLink('data:text/html,hi')).toBeUndefined()
    expect(normaliseLink('not a link')).toBeUndefined()
    expect(normaliseLink('   ')).toBeUndefined()
  })
})

/** Render the editor and wait for its instance. */
async function renderEditor(requestId = 'req_0001', initialHtml?: string) {
  let instance: Editor | undefined
  const view = render(
    <ReplyEditor
      requestId={requestId}
      initialHtml={initialHtml}
      onReady={(editor) => {
        instance = editor
      }}
    />,
  )
  await waitFor(() => expect(instance).toBeDefined())
  if (!instance) throw new Error('No editor')
  return { ...view, editor: instance }
}

describe('ReplyEditor', () => {
  it('is a labelled multi-line textbox with a formatting toolbar', async () => {
    await renderEditor()
    const box = screen.getByRole('textbox', { name: 'Reply' })
    expect(box.getAttribute('aria-multiline')).toBe('true')
    const toolbar = screen.getByRole('toolbar', { name: 'Formatting' })
    for (const name of [
      'Bold',
      'Italic',
      'Bulleted list',
      'Numbered list',
      'Link',
      'Undo',
      'Redo',
    ]) {
      expect(toolbar.querySelector(`[aria-label="${name}"]`)).toBeTruthy()
    }
  })

  it('formats with the toolbar and undoes it', async () => {
    const user = userEvent.setup()
    const { editor } = await renderEditor('req_0001', '<p>Please sign it</p>')
    act(() => {
      editor.commands.selectAll()
    })

    await user.click(screen.getByRole('button', { name: 'Bold' }))
    expect(editor.getHTML()).toBe('<p><strong>Please sign it</strong></p>')
    expect(screen.getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')).toBe('true')

    await user.click(screen.getByRole('button', { name: 'Bulleted list' }))
    expect(editor.getHTML()).toContain('<ul>')

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(editor.getHTML()).toBe('<p>Please sign it</p>')
    expect(screen.getByRole('button', { name: 'Redo' }).hasAttribute('disabled')).toBe(false)
  })

  it('adds a link to the selection and refuses an unsafe one', async () => {
    const user = userEvent.setup()
    const { editor } = await renderEditor('req_0001', '<p>See the playbook</p>')
    act(() => {
      editor.commands.setTextSelection({ from: 9, to: 17 })
    })

    await user.click(screen.getByRole('button', { name: 'Link' }))
    const address = screen.getByRole('textbox', { name: 'Link address' })
    await user.type(address, 'javascript:alert(1){Enter}')
    expect(screen.getByText(/Enter a web address/)).toBeTruthy()
    expect(editor.getHTML()).not.toContain('href')

    await user.clear(address)
    await user.type(address, 'larinde.example/playbook{Enter}')
    expect(editor.getHTML()).toContain('href="https://larinde.example/playbook"')
    expect(editor.getHTML()).toContain('>playbook</a>')
    expect(screen.queryByRole('textbox', { name: 'Link address' })).toBeNull()
  })

  it('moves between toolbar buttons with the arrow keys, keeping one tab stop', async () => {
    const user = userEvent.setup()
    await renderEditor()
    const bold = screen.getByRole('button', { name: 'Bold' })
    const italic = screen.getByRole('button', { name: 'Italic' })
    expect(bold.tabIndex).toBe(0)
    expect(italic.tabIndex).toBe(-1)

    bold.focus()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(italic)
    await waitFor(() => expect(italic.tabIndex).toBe(0))
    expect(bold.tabIndex).toBe(-1)
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Redo' }))
  })

  it('saves what is typed per request and restores it on return', async () => {
    const { editor, unmount } = await renderEditor('req_0001')
    act(() => {
      editor.commands.insertContent('<p>Hi <em>Ada</em></p>')
    })
    // Leaving straight away still saves, without waiting for the delay.
    unmount()
    expect(loadReply('req_0001')).toBe('<p>Hi <em>Ada</em></p>')

    const other = await renderEditor('req_0002')
    expect(other.editor.isEmpty).toBe(true)
    other.unmount()

    const back = await renderEditor('req_0001', '<p>An AI draft</p>')
    expect(back.editor.getHTML()).toBe('<p>Hi <em>Ada</em></p>')
  })

  it('saves at once when the page is hidden, before the save delay', async () => {
    const { editor } = await renderEditor('req_0005')
    act(() => {
      editor.commands.insertContent('Typed just before a reload')
    })
    expect(loadReply('req_0005')).toBeUndefined()
    window.dispatchEvent(new Event('pagehide'))
    expect(loadReply('req_0005')).toBe('<p>Typed just before a reload</p>')
  })

  it('starts from the given text when nothing is saved, and forgets a reply cleared to blank', async () => {
    saveReply('req_0003', '<p>Old</p>')
    const { editor, unmount } = await renderEditor('req_0004', '<p>An AI draft</p>')
    expect(editor.getHTML()).toBe('<p>An AI draft</p>')
    unmount()

    const restored = await renderEditor('req_0003')
    act(() => {
      restored.editor.commands.clearContent(true)
    })
    restored.unmount()
    expect(loadReply('req_0003')).toBeUndefined()
  })
})
