import { describe, expect, it } from 'vitest'
import {
  DraftSchema,
  LegalRequestSchema,
  MessageSchema,
  PersonSchema,
  PolicyDocSchema,
} from './schemas'

const validRequest = {
  id: 'req_001',
  subject: 'Can we sign the Brightline mutual NDA as is?',
  body: 'Hi team, Brightline sent over their standard mutual NDA...',
  requesterId: 'per_101',
  channel: 'email',
  category: 'nda',
  urgency: 'high',
  status: 'new',
  assigneeId: null,
  receivedAt: '2026-12-01T09:00:00.000Z',
  dueAt: '2026-12-02T09:00:00.000Z',
  isUnread: true,
  tags: [],
  attachments: [
    { id: 'att_1', name: 'Brightline-NDA.pdf', mimeType: 'application/pdf', sizeBytes: 182_000 },
  ],
}

describe('LegalRequestSchema', () => {
  it('accepts a valid request', () => {
    expect(LegalRequestSchema.parse(validRequest)).toEqual(validRequest)
  })

  it('accepts an assigned request', () => {
    const result = LegalRequestSchema.safeParse({ ...validRequest, assigneeId: 'per_001' })
    expect(result.success).toBe(true)
  })

  it('rejects a value outside a fixed set', () => {
    const result = LegalRequestSchema.safeParse({ ...validRequest, status: 'archived' })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['status'])
  })

  it('rejects a due time before the received time', () => {
    const result = LegalRequestSchema.safeParse({
      ...validRequest,
      dueAt: '2026-11-30T09:00:00.000Z',
    })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.path).toEqual(['dueAt'])
  })

  it('rejects a date that is not ISO 8601', () => {
    const result = LegalRequestSchema.safeParse({ ...validRequest, receivedAt: '01/12/2026' })
    expect(result.success).toBe(false)
  })

  it('rejects a missing field', () => {
    const { subject: _omitted, ...withoutSubject } = validRequest
    expect(LegalRequestSchema.safeParse(withoutSubject).success).toBe(false)
  })

  it('drops unknown fields instead of passing them through', () => {
    const parsed = LegalRequestSchema.parse({ ...validRequest, injected: true })
    expect(parsed).not.toHaveProperty('injected')
  })
})

describe('PersonSchema', () => {
  const person = {
    id: 'per_001',
    name: 'Ada Okafor',
    email: 'ada@example.test',
    role: 'lawyer',
    department: 'legal',
    avatarColour: '#3451c6',
  }

  it('accepts a valid person', () => {
    expect(PersonSchema.safeParse(person).success).toBe(true)
  })

  it('rejects an invalid email or colour', () => {
    expect(PersonSchema.safeParse({ ...person, email: 'not-an-email' }).success).toBe(false)
    expect(PersonSchema.safeParse({ ...person, avatarColour: 'blue' }).success).toBe(false)
  })
})

describe('MessageSchema', () => {
  it('accepts replies and internal notes, and nothing else', () => {
    const message = {
      id: 'msg_1',
      requestId: 'req_001',
      authorId: 'per_001',
      kind: 'note',
      bodyHtml: '<p>Checked with finance.</p>',
      sentAt: '2026-12-01T10:00:00.000Z',
    }
    expect(MessageSchema.safeParse(message).success).toBe(true)
    expect(MessageSchema.safeParse({ ...message, kind: 'reply' }).success).toBe(true)
    expect(MessageSchema.safeParse({ ...message, kind: 'email' }).success).toBe(false)
  })
})

describe('DraftSchema', () => {
  const draft = {
    id: 'dft_1',
    requestId: 'req_001',
    text: '',
    confidence: 'low',
    reason: 'Regulatory filings depend on facts the request does not give.',
    sources: ['pol_03'],
    state: 'streaming',
    tone: 'default',
  }

  it('allows empty text while streaming', () => {
    expect(DraftSchema.safeParse(draft).success).toBe(true)
  })

  it('requires a reason for the confidence level', () => {
    expect(DraftSchema.safeParse({ ...draft, reason: '' }).success).toBe(false)
  })
})

describe('PolicyDocSchema', () => {
  it('requires a title and an excerpt', () => {
    expect(
      PolicyDocSchema.safeParse({ id: 'pol_01', title: 'NDA playbook', excerpt: '' }).success,
    ).toBe(false)
  })
})
