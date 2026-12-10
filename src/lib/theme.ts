/**
 * Theme preference: "system" follows the OS setting, "light" and "dark" override it.
 *
 * The tokens in styles/tokens.css do the actual switching through CSS
 * `color-scheme`; this module only stores the choice and sets
 * <html data-theme>. An inline script in index.html applies the saved choice
 * before first paint so there is no flash of the wrong theme. Keep the storage
 * key and attribute in sync with that script.
 */

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]

export const THEME_STORAGE_KEY = 'docket-theme'

function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value)
}

export function readThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(stored) ? stored : 'system'
  } catch {
    // Storage can throw in private modes or when disabled; fall back to the OS setting.
    return 'system'
  }
}

export function applyThemePreference(preference: ThemePreference): void {
  const root = document.documentElement
  if (preference === 'system') {
    root.removeAttribute('data-theme')
  } else {
    root.setAttribute('data-theme', preference)
  }
}

export function setThemePreference(preference: ThemePreference): void {
  applyThemePreference(preference)
  try {
    if (preference === 'system') {
      localStorage.removeItem(THEME_STORAGE_KEY)
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, preference)
    }
  } catch {
    // The theme still applies for this visit even if it cannot be saved.
  }
}
