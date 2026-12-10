/**
 * Builds the demo dataset: people, policy docs, 1,000 requests with their
 * threads, and the scripted AI draft for each request.
 *
 * Output depends only on `seed` and `now`, so the same inputs always give the
 * same data. The app passes the real current time on first load, so deadlines
 * and "new this morning" are always relative to when the reviewer opens it.
 */
import { computeDueAt } from '../../domain/due'
import type { Attachment, LegalRequest, Message, Person, PolicyDoc } from '../../domain/schemas'
import {
  URGENCIES,
  type Category,
  type Confidence,
  type RequestStatus,
  type Urgency,
} from '../../domain/values'
import { CITIES, COUNTERPARTIES, PRODUCTS } from './company'
import { CURRENT_USER_ID, generatePeople } from './people'
import { POLICY_DOCS } from './policies'
import { createRandom, type Random } from './random'
import { TEMPLATES, type RequestTemplate } from './templates'

/** The scripted draft for one request, streamed when the request is opened. */
export interface DraftScript {
  requestId: string
  text: string
  confidence: Confidence
  reason: string
  sources: string[]
}

export interface SeedData {
  people: Person[]
  policyDocs: PolicyDoc[]
  requests: LegalRequest[]
  messages: Message[]
  draftScripts: DraftScript[]
}

export interface SeedOptions {
  seed?: number
  now?: Date
  requestCount?: number
  /** How many requests arrive "this morning" as New and unread (scenario 1). */
  freshCount?: number
}

export const DEFAULT_SEED = 20261209

const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR
const SPAN_DAYS = 60

/** About 40% general questions, 30% NDAs and contracts, 30% everything else. */
const CATEGORY_WEIGHTS: Record<Category, number> = {
  general: 40,
  nda: 15,
  contract_review: 15,
  marketing_approval: 7,
  employment: 8,
  privacy: 7,
  vendor: 8,
}

/** Share of requests each lawyer handles. Ada carries the most. */
const LAWYER_WEIGHTS = { per_ada: 45, per_bisi: 30, per_ibrahim: 25 } as const

const INTERNAL_NOTES = [
  'Checking with Finance on the amount before I reply.',
  'Similar question came up last quarter; reusing that answer.',
  'Asked the DPO for a view. Waiting to hear back.',
  'Counterparty is new to us. Running the vendor checks first.',
  'Need to see the full contract before answering. Requested it.',
  'Flagging for the weekly legal sync.',
] as const

const REQUESTER_FOLLOW_UPS = [
  'Thanks, that’s really clear.',
  'Perfect, thank you!',
  'Got it, I’ll go ahead on that basis.',
  'Thanks. I’ve sent the details over.',
] as const

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
// prettier-ignore
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** "Tuesday 15 December", in Lagos time (UTC+1, no daylight saving). */
function formatLagosDate(time: number): string {
  const lagos = new Date(time + HOUR)
  return `${WEEKDAYS[lagos.getUTCDay()]} ${lagos.getUTCDate()} ${MONTHS[lagos.getUTCMonth()]}`
}

function formatNaira(millions: number): string {
  return `₦${millions.toLocaleString('en-US', { maximumFractionDigits: 1 })} million`
}

function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match)
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/** Plain text with blank-line paragraphs to simple HTML. */
export function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replaceAll('\n', '<br>')}</p>`)
    .join('')
}

function shiftUrgency(random: Random, urgency: Urgency): Urgency {
  if (!random.chance(0.2)) return urgency
  const index = URGENCIES.indexOf(urgency) + (random.chance(0.5) ? -1 : 1)
  return URGENCIES[Math.min(Math.max(index, 0), URGENCIES.length - 1)] ?? urgency
}

function pickStatus(random: Random, ageMs: number): RequestStatus {
  if (ageMs < 3 * DAY) {
    return random.weighted({ new: 25, in_progress: 30, waiting: 15, replied: 20, done: 10 })
  }
  if (ageMs < 14 * DAY) {
    return random.weighted({ in_progress: 10, waiting: 15, replied: 25, done: 50 })
  }
  return random.weighted({ replied: 10, done: 90 })
}

function firstName(person: Person): string {
  return person.name.split(' ')[0] ?? person.name
}

export function generateSeed(options: SeedOptions = {}): SeedData {
  const { seed = DEFAULT_SEED, now = new Date(), requestCount = 1000, freshCount = 24 } = options
  const random = createRandom(seed)
  const nowMs = now.getTime()

  const people = generatePeople(random)
  const requesters = people.filter((person) => person.role === 'requester')
  const peopleById = new Map(people.map((person) => [person.id, person]))

  const templatesByCategory = new Map<Category, RequestTemplate[]>()
  for (const template of TEMPLATES) {
    const list = templatesByCategory.get(template.category) ?? []
    list.push(template)
    templatesByCategory.set(template.category, list)
  }

  // Arrival times, oldest first. The newest `freshCount` arrived in the last
  // few hours; the rest are spread over the previous 60 days.
  const ages = Array.from({ length: requestCount }, (_, index) =>
    index < freshCount
      ? random.int(5, 6 * 60) * 60 * 1000
      : random.int(6 * 60, SPAN_DAYS * 24 * 60) * 60 * 1000,
  ).sort((a, b) => b - a)
  const freshFrom = requestCount - freshCount

  const requests: LegalRequest[] = []
  const messages: Message[] = []
  const draftScripts: DraftScript[] = []

  ages.forEach((ageMs, index) => {
    const id = `req_${String(index + 1).padStart(4, '0')}`
    const receivedMs = nowMs - ageMs
    const isFresh = index >= freshFrom

    const category = random.weighted(CATEGORY_WEIGHTS)
    const template = random.pick(templatesByCategory.get(category) ?? TEMPLATES)
    const requester = random.pick(requesters)
    const values = {
      first: firstName(requester),
      counterparty: random.pick(COUNTERPARTIES),
      amount: formatNaira(random.int(8, 900) / 10),
      date: formatLagosDate(receivedMs + random.int(3, 20) * DAY),
      city: random.pick(CITIES),
      product: random.pick(PRODUCTS),
    }

    const urgency = shiftUrgency(random, template.urgency)
    const status: RequestStatus = isFresh ? 'new' : pickStatus(random, ageMs)
    const assigneeId =
      status === 'new' && random.chance(0.7) ? null : random.weighted(LAWYER_WEIGHTS)
    const receivedAt = new Date(receivedMs).toISOString()

    const attachments: Attachment[] = (template.attachments ?? []).map((file, fileIndex) => ({
      id: `att_${id.slice(4)}_${fileIndex + 1}`,
      name: fill(file.name, values),
      mimeType: file.mimeType,
      sizeBytes: random.int(40, 2400) * 1024,
    }))

    requests.push({
      id,
      subject: fill(template.subject, values),
      body: fill(template.body, values),
      requesterId: requester.id,
      channel: template.channel,
      category,
      urgency,
      status,
      assigneeId,
      receivedAt,
      dueAt: computeDueAt(receivedAt, urgency),
      // New requests are unread; a few waiting ones have an unread answer from the requester.
      isUnread: status === 'new' || (status === 'waiting' && random.chance(0.3)),
      tags: template.flawed && status !== 'new' && random.chance(0.5) ? ['complex'] : [],
      attachments,
    })

    const draftText = fill(template.draft.text, values)
    draftScripts.push({
      requestId: id,
      text: draftText,
      confidence: template.draft.confidence,
      reason: template.draft.reason,
      sources: [...template.draft.sources],
    })

    // Thread: replies and notes that already happened, never in the future.
    const lawyer = assigneeId ? peopleById.get(assigneeId) : undefined
    if (!lawyer) return
    const at = (hoursAfterReceived: number) =>
      new Date(Math.min(receivedMs + hoursAfterReceived * HOUR, nowMs - 60 * 1000)).toISOString()
    let messageNumber = 0
    const addMessage = (message: Omit<Message, 'id' | 'requestId'>) => {
      messageNumber += 1
      messages.push({ id: `msg_${id.slice(4)}_${messageNumber}`, requestId: id, ...message })
    }

    if (status === 'in_progress' && random.chance(0.4)) {
      addMessage({
        authorId: lawyer.id,
        kind: 'note',
        bodyHtml: textToHtml(random.pick(INTERNAL_NOTES)),
        sentAt: at(random.int(1, 4)),
      })
    }

    if (status === 'waiting' || status === 'replied' || status === 'done') {
      // Flawed drafts were not sent as written: the lawyer replied in their own words.
      const replyText = template.flawed
        ? `Hi ${values.first},\n\nThanks for checking with us first. This one needs more care than it looks, so I've set up a short call to go through the details before you go ahead.\n\nBest,\n${firstName(lawyer)}`
        : draftText.replace('Larinde Legal', firstName(lawyer))
      const replyHours = random.int(1, urgency === 'urgent' ? 3 : 20)
      addMessage({
        authorId: lawyer.id,
        kind: 'reply',
        bodyHtml: textToHtml(replyText),
        sentAt: at(replyHours),
      })
      if (status === 'done' && random.chance(0.3)) {
        addMessage({
          authorId: requester.id,
          kind: 'reply',
          bodyHtml: textToHtml(random.pick(REQUESTER_FOLLOW_UPS)),
          sentAt: at(replyHours + random.int(1, 6)),
        })
      }
    }
  })

  return {
    people,
    policyDocs: POLICY_DOCS.map((doc) => ({ ...doc })),
    requests,
    messages,
    draftScripts,
  }
}

export { CURRENT_USER_ID }
