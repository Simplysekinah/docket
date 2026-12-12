import { Placeholder } from '@tiptap/extensions'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { normaliseLink } from './links'
import { loadReply, saveReply } from './replyStorage'

const SAVE_DELAY_MS = 300

interface ToolButtonProps {
  label: string
  shortcut?: string
  pressed?: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}

function ToolButton({ label, shortcut, pressed, disabled, onClick, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      aria-keyshortcuts={shortcut}
      title={shortcut ? `${label} (${shortcut.replace('Control', 'Ctrl')})` : label}
      disabled={disabled}
      // Keep the editor's selection when a button is clicked.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="inline-flex size-7 items-center justify-center rounded-sm text-sm text-fg hover:bg-surface disabled:text-fg-muted disabled:opacity-50 disabled:hover:bg-transparent aria-pressed:bg-accent-soft aria-pressed:text-accent"
    >
      {children}
    </button>
  )
}

const icon = 'size-4'

/** Formatting toolbar: one tab stop, arrow keys move between buttons. */
function Toolbar({ editor, onLink }: { editor: Editor; onLink: () => void }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      bold: current.isActive('bold'),
      italic: current.isActive('italic'),
      bulletList: current.isActive('bulletList'),
      orderedList: current.isActive('orderedList'),
      link: current.isActive('link'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  })
  const ref = useRef<HTMLDivElement>(null)
  const [focusIndex, setFocusIndex] = useState(0)

  // Roving tab index: only one button is in the tab order at a time.
  useEffect(() => {
    const buttons = ref.current?.querySelectorAll<HTMLButtonElement>('button')
    buttons?.forEach((button, index) => {
      button.tabIndex = index === focusIndex ? 0 : -1
    })
  })

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (current === -1) return
    const last = buttons.length - 1
    const next =
      event.key === 'ArrowRight'
        ? current === last
          ? 0
          : current + 1
        : event.key === 'ArrowLeft'
          ? current === 0
            ? last
            : current - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : undefined
    if (next === undefined) return
    event.preventDefault()
    setFocusIndex(next)
    buttons[next]?.focus()
  }

  const chain = () => editor.chain().focus()

  return (
    // The toolbar itself is not a tab stop: its buttons are, one at a time.
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      ref={ref}
      role="toolbar"
      aria-label="Formatting"
      onKeyDown={onKeyDown}
      className="flex flex-wrap items-center gap-0.5 border-b border-border px-1.5 py-1"
    >
      <ToolButton
        label="Bold"
        shortcut="Control+B"
        pressed={state.bold}
        onClick={() => chain().toggleBold().run()}
      >
        <span className="font-bold">B</span>
      </ToolButton>
      <ToolButton
        label="Italic"
        shortcut="Control+I"
        pressed={state.italic}
        onClick={() => chain().toggleItalic().run()}
      >
        <span className="font-serif italic">I</span>
      </ToolButton>
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
      <ToolButton
        label="Bulleted list"
        shortcut="Control+Shift+8"
        pressed={state.bulletList}
        onClick={() => chain().toggleBulletList().run()}
      >
        <svg viewBox="0 0 16 16" className={icon} fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="4" r="1.2" />
          <circle cx="3" cy="8" r="1.2" />
          <circle cx="3" cy="12" r="1.2" />
          <rect x="6" y="3.4" width="8" height="1.2" rx=".6" />
          <rect x="6" y="7.4" width="8" height="1.2" rx=".6" />
          <rect x="6" y="11.4" width="8" height="1.2" rx=".6" />
        </svg>
      </ToolButton>
      <ToolButton
        label="Numbered list"
        shortcut="Control+Shift+7"
        pressed={state.orderedList}
        onClick={() => chain().toggleOrderedList().run()}
      >
        <svg viewBox="0 0 16 16" className={icon} fill="currentColor" aria-hidden="true">
          <text x="0.5" y="5.5" fontSize="4.5" fontFamily="sans-serif">
            1
          </text>
          <text x="0.5" y="13.5" fontSize="4.5" fontFamily="sans-serif">
            2
          </text>
          <rect x="6" y="3.4" width="8" height="1.2" rx=".6" />
          <rect x="6" y="11.4" width="8" height="1.2" rx=".6" />
        </svg>
      </ToolButton>
      <ToolButton label="Link" shortcut="Control+K" pressed={state.link} onClick={onLink}>
        <svg
          viewBox="0 0 16 16"
          className={icon}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M6.5 9.5a3 3 0 0 0 4.2 0l2-2a3 3 0 0 0-4.2-4.2l-.6.6" strokeLinecap="round" />
          <path d="M9.5 6.5a3 3 0 0 0-4.2 0l-2 2a3 3 0 0 0 4.2 4.2l.6-.6" strokeLinecap="round" />
        </svg>
      </ToolButton>
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
      <ToolButton
        label="Undo"
        shortcut="Control+Z"
        disabled={!state.canUndo}
        onClick={() => chain().undo().run()}
      >
        <svg
          viewBox="0 0 16 16"
          className={icon}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M5 4L2 7l3 3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M2.5 7H10a4 4 0 0 1 0 8H8" strokeLinecap="round" />
        </svg>
      </ToolButton>
      <ToolButton
        label="Redo"
        shortcut="Control+Shift+Z"
        disabled={!state.canRedo}
        onClick={() => chain().redo().run()}
      >
        <svg
          viewBox="0 0 16 16"
          className={icon}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M11 4l3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13.5 7H6a4 4 0 0 0 0 8h2" strokeLinecap="round" />
        </svg>
      </ToolButton>
    </div>
  )
}

/** The inline form for adding, changing or removing a link. */
function LinkForm({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const inputId = useId()
  const errorId = useId()
  const existing = editor.getAttributes('link').href as string | undefined
  const [value, setValue] = useState(existing ?? '')
  const [error, setError] = useState(false)

  function close() {
    onClose()
    editor.commands.focus()
  }

  function apply() {
    const href = normaliseLink(value)
    if (!href) {
      setError(true)
      return
    }
    const { empty } = editor.state.selection
    if (empty && !editor.isActive('link')) {
      // Nothing selected: insert the address itself as the link text.
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: value.trim(),
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run()
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    }
    onClose()
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        apply()
      }}
      className="flex flex-wrap items-center gap-2 border-b border-border px-2 py-1.5 text-sm"
    >
      <label htmlFor={inputId} className="text-fg-muted">
        Link address
      </label>
      <input
        id={inputId}
        // The form opens on request, so taking focus is expected.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          setError(false)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            close()
          }
        }}
        aria-invalid={error}
        aria-describedby={error ? errorId : undefined}
        placeholder="https://"
        className="min-w-0 flex-1 rounded-sm border border-border-input bg-raised px-2 py-0.5"
      />
      <button
        type="submit"
        className="rounded-sm px-2 py-0.5 font-medium text-accent hover:bg-surface"
      >
        Apply
      </button>
      {existing && (
        <button
          type="button"
          onClick={() => {
            editor.chain().focus().extendMarkRange('link').unsetLink().run()
            onClose()
          }}
          className="rounded-sm px-2 py-0.5 hover:bg-surface"
        >
          Remove link
        </button>
      )}
      <button type="button" onClick={close} className="rounded-sm px-2 py-0.5 hover:bg-surface">
        Cancel
      </button>
      {error && (
        <p id={errorId} className="w-full text-danger">
          Enter a web address like larinde.example or an email address.
        </p>
      )}
    </form>
  )
}

interface ReplyEditorProps {
  requestId: string
  /** Used when nothing is saved for this request yet, e.g. an edited AI draft. */
  initialHtml?: string
  /** Told whether the editor has any text, after each change. */
  onEmptyChange?: (empty: boolean) => void
  /** For tests: the editor instance once it exists. */
  onReady?: (editor: Editor) => void
}

/**
 * The reply editor (requirement A3): bold, italic, lists, links, undo and
 * redo. What is typed is saved per request and restored on return.
 */
export function ReplyEditor({ requestId, initialHtml, onEmptyChange, onReady }: ReplyEditorProps) {
  const [linkOpen, setLinkOpen] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pending = useRef<string | undefined>(undefined)
  const onEmptyChangeRef = useRef(onEmptyChange)
  useEffect(() => {
    onEmptyChangeRef.current = onEmptyChange
  })

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        code: false,
        horizontalRule: false,
        strike: false,
        underline: false,
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          protocols: ['mailto'],
          isAllowedUri: (url) => normaliseLink(url) !== undefined,
          HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
        },
      }),
      Placeholder.configure({ placeholder: 'Write your reply…' }),
    ],
    content: loadReply(requestId) ?? initialHtml ?? '',
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Reply',
        class: 'reply-editor min-h-40 px-3 py-2 outline-none',
      },
      handleKeyDown: (_view, event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault()
          setLinkOpen(true)
          return true
        }
        return false
      },
    },
    onCreate: ({ editor: created }) => {
      onEmptyChangeRef.current?.(created.isEmpty)
    },
    onUpdate: ({ editor: updated }) => {
      onEmptyChangeRef.current?.(updated.isEmpty)
      pending.current = updated.getHTML()
      clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        if (pending.current !== undefined) saveReply(requestId, pending.current)
        pending.current = undefined
      }, SAVE_DELAY_MS)
    },
  })

  // Save straight away when leaving the request or the page, so a quick switch,
  // reload or closed tab never loses typing. React cleanup does not run when
  // the page unloads, hence the pagehide listener.
  useEffect(() => {
    const flush = () => {
      clearTimeout(saveTimer.current)
      if (pending.current !== undefined) saveReply(requestId, pending.current)
      pending.current = undefined
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [requestId])

  useEffect(() => {
    if (editor) onReady?.(editor)
  }, [editor, onReady])

  if (!editor) return null

  return (
    <div className="flex min-h-0 flex-col rounded-lg border border-border-input bg-raised focus-within:border-accent">
      <Toolbar editor={editor} onLink={() => setLinkOpen(true)} />
      {linkOpen && <LinkForm editor={editor} onClose={() => setLinkOpen(false)} />}
      <EditorContent editor={editor} className="min-h-0 overflow-y-auto" />
    </div>
  )
}
