/**
 * Knobs for how the mock API behaves. The demo controls panel (a later step)
 * changes them; they persist in localStorage so a refresh keeps them.
 */
import { z } from 'zod'

const MockSettingsSchema = z.object({
  /** Each response waits a random time in this range, in milliseconds. */
  minLatencyMs: z.number().int().min(0).max(10_000),
  maxLatencyMs: z.number().int().min(0).max(10_000),
  /** Share of API calls that fail with a simulated network error, 0 to 1. */
  failureRate: z.number().min(0).max(1),
  /** AI drafts stream at a random speed in this range, in words per second. */
  draftMinWordsPerSecond: z.number().min(1).max(100_000),
  draftMaxWordsPerSecond: z.number().min(1).max(100_000),
  /** Share of draft streams that stop partway, 0 to 1. */
  draftDropRate: z.number().min(0).max(1),
})
export type MockSettings = z.infer<typeof MockSettingsSchema>

export const DEFAULT_MOCK_SETTINGS: MockSettings = {
  minLatencyMs: 150,
  maxLatencyMs: 450,
  failureRate: 0,
  draftMinWordsPerSecond: 20,
  draftMaxWordsPerSecond: 40,
  draftDropRate: 0,
}

const STORAGE_KEY = 'docket-mock-settings'

function storage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

let current: MockSettings = load()

function load(): MockSettings {
  try {
    const raw = storage()?.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_MOCK_SETTINGS
    const parsed = MockSettingsSchema.safeParse({ ...DEFAULT_MOCK_SETTINGS, ...JSON.parse(raw) })
    return parsed.success ? parsed.data : DEFAULT_MOCK_SETTINGS
  } catch {
    return DEFAULT_MOCK_SETTINGS
  }
}

export function getMockSettings(): MockSettings {
  return current
}

export function setMockSettings(changes: Partial<MockSettings>): MockSettings {
  const next = MockSettingsSchema.parse({ ...current, ...changes })
  if (next.maxLatencyMs < next.minLatencyMs) next.maxLatencyMs = next.minLatencyMs
  if (next.draftMaxWordsPerSecond < next.draftMinWordsPerSecond) {
    next.draftMaxWordsPerSecond = next.draftMinWordsPerSecond
  }
  current = next
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // Settings still apply for this visit if they cannot be saved.
  }
  return next
}
