/**
 * UI state that is not server data: theme and sidebar. Server data lives in
 * TanStack Query, never here.
 */
import { create } from 'zustand'
import { readThemePreference, setThemePreference, type ThemePreference } from '../lib/theme'

interface UiState {
  theme: ThemePreference
  setTheme: (theme: ThemePreference) => void
  sidebarCollapsed: boolean
  toggleSidebar: () => void
}

export const useUiStore = create<UiState>()((set) => ({
  theme: readThemePreference(),
  setTheme: (theme) => {
    setThemePreference(theme)
    set({ theme })
  },
  sidebarCollapsed: false,
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
}))
