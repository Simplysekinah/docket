import { THEME_PREFERENCES, type ThemePreference } from '../lib/theme'
import { useUiStore } from '../stores/uiStore'

const LABELS: Record<ThemePreference, string> = { system: 'Auto', light: 'Light', dark: 'Dark' }

/** System, light or dark, as a radio group so it works with arrow keys. */
export function ThemeToggle() {
  const theme = useUiStore((state) => state.theme)
  const setTheme = useUiStore((state) => state.setTheme)

  return (
    <fieldset className="flex gap-0.5 rounded-md border border-border bg-raised p-0.5">
      <legend className="sr-only">Theme</legend>
      {THEME_PREFERENCES.map((option) => (
        <label
          key={option}
          className="flex-1 cursor-pointer rounded-sm px-2 py-0.5 text-center text-xs text-fg-muted has-checked:bg-accent-soft has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name="theme"
            value={option}
            checked={theme === option}
            onChange={() => setTheme(option)}
            className="sr-only"
          />
          {LABELS[option]}
        </label>
      ))}
    </fieldset>
  )
}
