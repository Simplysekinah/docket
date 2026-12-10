interface ImportMetaEnv {
  /** "false" turns off the in-browser mock API, for use with a real backend. */
  readonly VITE_USE_MOCK_API?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
