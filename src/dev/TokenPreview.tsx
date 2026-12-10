/**
 * Temporary page that shows the design tokens in use, so both themes can be
 * checked by eye. It is replaced by the three-pane shell in a later step.
 */
import { useState } from 'react'
import {
  THEME_PREFERENCES,
  readThemePreference,
  setThemePreference,
  type ThemePreference,
} from '../lib/theme'

const SWATCHES = [
  ['canvas', 'bg-canvas'],
  ['surface', 'bg-surface'],
  ['raised', 'bg-raised'],
  ['accent-solid', 'bg-accent-solid'],
  ['accent-soft', 'bg-accent-soft'],
  ['success-soft', 'bg-success-soft'],
  ['warning-soft', 'bg-warning-soft'],
  ['danger-soft', 'bg-danger-soft'],
] as const

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
}

function ThemePicker() {
  const [preference, setPreference] = useState<ThemePreference>(readThemePreference)

  return (
    <fieldset className="flex items-center gap-1 rounded-md border border-border bg-raised p-1">
      <legend className="sr-only">Theme</legend>
      {THEME_PREFERENCES.map((option) => (
        <label
          key={option}
          className="cursor-pointer rounded-sm px-3 py-1 text-sm text-fg-muted transition-colors has-checked:bg-accent-soft has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name="theme"
            value={option}
            checked={preference === option}
            onChange={() => {
              setPreference(option)
              setThemePreference(option)
            }}
            className="sr-only"
          />
          {THEME_LABELS[option]}
        </label>
      ))}
    </fieldset>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-raised p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none">
      <path d="M3 8.5l3 3 7-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

function DotIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5">
      <circle cx="8" cy="8" r="4" fill="currentColor" />
    </svg>
  )
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-3.5" fill="none">
      <path d="M8 4v5M8 11.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function TokenPreview() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex items-center justify-between border-b border-border bg-surface px-6 py-4">
        <div>
          <h1 className="text-xl font-semibold">Docket</h1>
          <p className="text-fg-muted">Design tokens preview</p>
        </div>
        <ThemePicker />
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 gap-6 p-6 md:grid-cols-2">
        <Section title="Surfaces">
          <ul className="grid grid-cols-4 gap-2">
            {SWATCHES.map(([name, className]) => (
              <li key={name} className="flex flex-col gap-1">
                <span className={`h-12 rounded-md border border-border ${className}`} />
                <span className="text-xs text-fg-muted">{name}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Type scale">
          <p className="text-xl font-semibold">Vendor NDA for Brightline (20px)</p>
          <p className="text-lg">Can we sign the mutual NDA as is? (16px)</p>
          <p>Base text for threads and lists, 14px on a 20px line. (14px)</p>
          <p className="text-sm text-fg-muted">Secondary text and metadata. (13px)</p>
          <p className="text-xs text-fg-muted">Timestamps and captions. (12px)</p>
        </Section>

        <Section title="Actions">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-md bg-accent-solid px-4 py-2 font-medium text-on-accent transition-colors hover:bg-accent-solid-hover"
            >
              Approve and send
            </button>
            <button
              type="button"
              className="rounded-md border border-border-strong bg-raised px-4 py-2 font-medium transition-colors hover:bg-surface"
            >
              Edit draft
            </button>
            <button
              type="button"
              className="rounded-md px-4 py-2 font-medium text-fg-muted transition-colors hover:bg-surface hover:text-fg"
            >
              Discard
            </button>
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Search requests</span>
            <input
              type="search"
              placeholder="Subject, sender or text"
              className="rounded-md border border-border-input bg-raised px-3 py-2 placeholder:text-fg-muted"
            />
          </label>
          <p>
            Links use the accent:{' '}
            <a href="#top" className="text-accent underline underline-offset-2">
              open the policy excerpt
            </a>
          </p>
        </Section>

        <Section title="Confidence and due times">
          <p className="text-sm text-fg-muted">
            Status is never shown by colour alone: each chip has an icon and a label.
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1 rounded-sm bg-success-soft px-2 py-0.5 text-sm font-medium text-success">
              <CheckIcon /> High confidence
            </span>
            <span className="inline-flex items-center gap-1 rounded-sm bg-warning-soft px-2 py-0.5 text-sm font-medium text-warning">
              <DotIcon /> Medium confidence
            </span>
            <span className="inline-flex items-center gap-1 rounded-sm bg-danger-soft px-2 py-0.5 text-sm font-medium text-danger">
              <AlertIcon /> Low confidence
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-sm bg-warning-soft px-2 py-0.5 text-sm text-warning">
              Due in 3h
            </span>
            <span className="rounded-sm bg-danger-soft px-2 py-0.5 text-sm text-danger">
              Overdue by 2h
            </span>
            <span className="rounded-sm bg-accent-soft px-2 py-0.5 text-sm text-accent">
              Selected row
            </span>
          </div>
        </Section>
      </main>

      <footer className="border-t border-border px-6 py-3 text-xs text-fg-muted">
        Demo data, not legal advice.
      </footer>
    </div>
  )
}
