import { describe, expect, it } from 'vitest'
import {
  LegalRequestSchema,
  MessageSchema,
  PersonSchema,
  PolicyDocSchema,
} from '../../domain/schemas'
import { CATEGORIES } from '../../domain/values'
import { generateSeed, textToHtml } from './generate'
import { TEMPLATES } from './templates'

const NOW = new Date('2026-12-09T08:30:00.000Z')
const DAY = 24 * 60 * 60 * 1000
const seed = generateSeed({ now: NOW })
const share = (count: number) => count / seed.requests.length

describe('generateSeed', () => {
  it('is deterministic for the same seed and time', () => {
    expect(generateSeed({ now: NOW })).toEqual(seed)
  })

  it('changes with a different seed', () => {
    const other = generateSeed({ now: NOW, seed: 1 })
    expect(other.requests.map((r) => r.subject)).not.toEqual(seed.requests.map((r) => r.subject))
  })

  it('creates the people and documents the PRD asks for', () => {
    const lawyers = seed.people.filter((p) => p.role === 'lawyer')
    const requesters = seed.people.filter((p) => p.role === 'requester')
    expect(lawyers).toHaveLength(3)
    expect(requesters).toHaveLength(40)
    expect(new Set(requesters.map((p) => p.department)).size).toBe(6)
    expect(seed.policyDocs).toHaveLength(12)
    expect(seed.requests).toHaveLength(1000)
  })

  it('produces data that passes every schema', () => {
    for (const person of seed.people) PersonSchema.parse(person)
    for (const doc of seed.policyDocs) PolicyDocSchema.parse(doc)
    for (const request of seed.requests) LegalRequestSchema.parse(request)
    for (const message of seed.messages) MessageSchema.parse(message)
  })

  it('uses unique ids and fictional email addresses', () => {
    const ids = [...seed.people, ...seed.requests, ...seed.messages].map((item) => item.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const person of seed.people) expect(person.email).toMatch(/@larinde\.example$/)
  })

  it('has the realistic category mix', () => {
    const count = (match: (category: string) => boolean) =>
      seed.requests.filter((r) => match(r.category)).length
    expect(share(count((c) => c === 'general'))).toBeCloseTo(0.4, 1)
    expect(share(count((c) => c === 'nda' || c === 'contract_review'))).toBeCloseTo(0.3, 1)
    for (const category of CATEGORIES) expect(count((c) => c === category)).toBeGreaterThan(0)
  })

  it('spreads requests over 60 days, oldest first, none in the future', () => {
    const times = seed.requests.map((r) => Date.parse(r.receivedAt))
    expect(times).toEqual([...times].sort((a, b) => a - b))
    expect(Math.min(...times)).toBeGreaterThanOrEqual(NOW.getTime() - 60 * DAY)
    expect(Math.max(...times)).toBeLessThanOrEqual(NOW.getTime())
  })

  it('opens to 24 new, unread requests (scenario 1)', () => {
    const newest = seed.requests.slice(-24)
    expect(newest.every((r) => r.status === 'new' && r.isUnread)).toBe(true)
  })

  it('has unassigned requests due within 24 hours (scenario 5)', () => {
    const dueSoon = seed.requests.filter(
      (r) =>
        r.assigneeId === null && r.status !== 'done' && Date.parse(r.dueAt) - NOW.getTime() < DAY,
    )
    expect(dueSoon.length).toBeGreaterThan(0)
  })

  it('fills every placeholder', () => {
    const texts = [
      ...seed.requests.flatMap((r) => [r.subject, r.body, ...r.attachments.map((a) => a.name)]),
      ...seed.draftScripts.map((d) => d.text),
      ...seed.messages.map((m) => m.bodyHtml),
    ]
    for (const text of texts) expect(text).not.toMatch(/\{\w+\}/)
  })

  it('keeps every message between its request arriving and now', () => {
    const received = new Map(seed.requests.map((r) => [r.id, Date.parse(r.receivedAt)]))
    for (const message of seed.messages) {
      const sent = Date.parse(message.sentAt)
      expect(sent).toBeGreaterThanOrEqual(received.get(message.requestId) ?? Infinity)
      expect(sent).toBeLessThanOrEqual(NOW.getTime())
    }
  })

  it('gives every request a draft that cites real policy documents', () => {
    const policyIds = new Set(seed.policyDocs.map((d) => d.id))
    expect(seed.draftScripts).toHaveLength(seed.requests.length)
    for (const draft of seed.draftScripts) {
      expect(draft.reason.length).toBeGreaterThan(0)
      for (const source of draft.sources) expect(policyIds.has(source)).toBe(true)
    }
  })

  it('includes at least 10 deliberately flawed, low-confidence drafts', () => {
    const flawed = TEMPLATES.filter((t) => t.flawed)
    expect(flawed.every((t) => t.draft.confidence === 'low')).toBe(true)
    expect(flawed.length).toBeGreaterThanOrEqual(5)
    expect(seed.draftScripts.filter((d) => d.confidence === 'low').length).toBeGreaterThanOrEqual(
      10,
    )
  })
})

describe('textToHtml', () => {
  it('escapes HTML and turns blank lines into paragraphs', () => {
    expect(textToHtml('Hi <b>Tolu</b>,\n\nLine one\nLine two')).toBe(
      '<p>Hi &lt;b&gt;Tolu&lt;/b&gt;,</p><p>Line one<br>Line two</p>',
    )
  })
})
