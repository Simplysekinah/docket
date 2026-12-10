/**
 * Zod schemas for Docket's five entities. TypeScript types are derived from
 * these, never written by hand, so the runtime check and the type cannot drift.
 *
 * The same schemas validate API responses in the client, which means a bad
 * payload fails loudly at the edge instead of deep inside a component.
 *
 * Dates travel as ISO 8601 strings (that is what JSON carries); convert them
 * to Date objects only where they are displayed or compared.
 */
import { z } from 'zod'
import {
  CATEGORIES,
  CHANNELS,
  CONFIDENCE_LEVELS,
  DEPARTMENTS,
  DRAFT_STATES,
  DRAFT_TONES,
  MESSAGE_KINDS,
  PERSON_ROLES,
  REQUEST_STATUSES,
  REQUEST_TAGS,
  URGENCIES,
} from './values'

const id = z.string().min(1)
const isoDateTime = z.iso.datetime({ offset: true })

export const RequestStatusSchema = z.enum(REQUEST_STATUSES)
export const CategorySchema = z.enum(CATEGORIES)
export const UrgencySchema = z.enum(URGENCIES)
export const ChannelSchema = z.enum(CHANNELS)
export const MessageKindSchema = z.enum(MESSAGE_KINDS)
export const ConfidenceSchema = z.enum(CONFIDENCE_LEVELS)
export const DraftStateSchema = z.enum(DRAFT_STATES)
export const DraftToneSchema = z.enum(DRAFT_TONES)
export const PersonRoleSchema = z.enum(PERSON_ROLES)
export const DepartmentSchema = z.enum(DEPARTMENTS)
export const RequestTagSchema = z.enum(REQUEST_TAGS)

export const PersonSchema = z.object({
  id,
  name: z.string().min(1),
  email: z.email(),
  role: PersonRoleSchema,
  department: DepartmentSchema,
  /** Background colour for the initials avatar, as #rrggbb. */
  avatarColour: z.string().regex(/^#[0-9a-f]{6}$/i, 'Expected a #rrggbb colour'),
})
export type Person = z.infer<typeof PersonSchema>

export const AttachmentSchema = z.object({
  id,
  name: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
})
export type Attachment = z.infer<typeof AttachmentSchema>

/**
 * A request from a colleague to the legal team. Named LegalRequest so it never
 * shadows the browser's built-in fetch Request type.
 */
export const LegalRequestSchema = z
  .object({
    id,
    subject: z.string().min(1),
    /** Plain text of the first message, used for the list preview and search. */
    body: z.string(),
    requesterId: id,
    channel: ChannelSchema,
    category: CategorySchema,
    urgency: UrgencySchema,
    status: RequestStatusSchema,
    /** null while the request is unassigned. */
    assigneeId: id.nullable(),
    receivedAt: isoDateTime,
    dueAt: isoDateTime,
    isUnread: z.boolean(),
    tags: z.array(RequestTagSchema),
    attachments: z.array(AttachmentSchema),
  })
  .refine((request) => Date.parse(request.dueAt) >= Date.parse(request.receivedAt), {
    message: 'dueAt must not be before receivedAt',
    path: ['dueAt'],
  })
export type LegalRequest = z.infer<typeof LegalRequestSchema>

export const MessageSchema = z.object({
  id,
  requestId: id,
  authorId: id,
  /** "note" is an internal note: shown to lawyers only, never sent. */
  kind: MessageKindSchema,
  /** Untrusted HTML: always sanitise with DOMPurify before rendering. */
  bodyHtml: z.string(),
  sentAt: isoDateTime,
})
export type Message = z.infer<typeof MessageSchema>

export const DraftSchema = z.object({
  id,
  requestId: id,
  /** May be partial while state is "streaming" or "stopped". */
  text: z.string(),
  confidence: ConfidenceSchema,
  /** One line explaining the confidence level (requirement A4). */
  reason: z.string().min(1),
  /** PolicyDoc ids the draft relied on (requirement A6). */
  sources: z.array(id),
  state: DraftStateSchema,
  tone: DraftToneSchema,
})
export type Draft = z.infer<typeof DraftSchema>

export const PolicyDocSchema = z.object({
  id,
  title: z.string().min(1),
  excerpt: z.string().min(1),
})
export type PolicyDoc = z.infer<typeof PolicyDocSchema>
