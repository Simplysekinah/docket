/**
 * The REST contract between the app and its API.
 *
 * Both sides import these schemas: the client validates every response with
 * them, and the mock server validates every request body. A real backend would
 * implement the same contract, and no component would need to change.
 *
 * Endpoints
 *   GET    /api/requests                 list, filtered and sorted (query below)
 *   GET    /api/requests/:id             one request with its thread
 *   PATCH  /api/requests/:id             change status, assignee, category...
 *   POST   /api/requests/bulk            apply one change to many requests
 *   POST   /api/requests/:id/messages    send a reply or add an internal note
 *   GET    /api/people                   lawyers and requesters
 *   GET    /api/policies                 policy documents drafts can cite
 *   GET    /api/drafts/:requestId/stream an AI draft, streamed as NDJSON events (below)
 */
import { z } from 'zod'
import {
  CategorySchema,
  ConfidenceSchema,
  DraftToneSchema,
  LegalRequestSchema,
  MessageKindSchema,
  MessageSchema,
  PersonSchema,
  PolicyDocSchema,
  RequestStatusSchema,
  RequestTagSchema,
  UrgencySchema,
} from '../domain/schemas'

export const API_BASE = '/api'

export const SORT_ORDERS = ['newest', 'oldest', 'due'] as const
export type SortOrder = (typeof SORT_ORDERS)[number]

/** Comma-separated lists in the query string, e.g. ?status=new,in_progress */
const csv = <T extends z.ZodType<unknown, string>>(item: T) =>
  z
    .string()
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(item))

export const RequestListQuerySchema = z.object({
  status: csv(RequestStatusSchema).optional(),
  category: csv(CategorySchema).optional(),
  urgency: csv(UrgencySchema).optional(),
  /** A person id, or "unassigned". */
  assignee: z.string().min(1).optional(),
  /** Free text matched against subject, body and requester name. */
  q: z.string().trim().optional(),
  sort: z.enum(SORT_ORDERS).default('newest'),
})
/** What the client sends: lists as arrays, before CSV encoding. */
export interface RequestListParams {
  status?: z.infer<typeof RequestStatusSchema>[]
  category?: z.infer<typeof CategorySchema>[]
  urgency?: z.infer<typeof UrgencySchema>[]
  assignee?: string
  q?: string
  sort?: SortOrder
}

export const RequestListResponseSchema = z.object({
  items: z.array(LegalRequestSchema),
  total: z.number().int().nonnegative(),
})
export type RequestListResponse = z.infer<typeof RequestListResponseSchema>

export const RequestDetailResponseSchema = z.object({
  request: LegalRequestSchema,
  messages: z.array(MessageSchema),
})
export type RequestDetailResponse = z.infer<typeof RequestDetailResponseSchema>

/** Fields a lawyer can change on a request. At least one is required. */
export const RequestPatchSchema = z
  .object({
    status: RequestStatusSchema,
    assigneeId: z.string().min(1).nullable(),
    category: CategorySchema,
    urgency: UrgencySchema,
    dueAt: z.iso.datetime({ offset: true }),
    isUnread: z.boolean(),
    tags: z.array(RequestTagSchema),
  })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Nothing to update' })
export type RequestPatch = z.infer<typeof RequestPatchSchema>

export const BulkPatchSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(1000),
  patch: RequestPatchSchema,
})
export type BulkPatch = z.infer<typeof BulkPatchSchema>

export const BulkPatchResponseSchema = z.object({ items: z.array(LegalRequestSchema) })

export const NewMessageSchema = z.object({
  kind: MessageKindSchema,
  bodyHtml: z.string().min(1).max(50_000),
})
export type NewMessage = z.infer<typeof NewMessageSchema>

export const NewMessageResponseSchema = z.object({
  message: MessageSchema,
  request: LegalRequestSchema,
})
export type NewMessageResponse = z.infer<typeof NewMessageResponseSchema>

export const PeopleResponseSchema = z.object({ items: z.array(PersonSchema) })
export const PoliciesResponseSchema = z.object({ items: z.array(PolicyDocSchema) })

export const API_ERROR_CODES = [
  'network_failure',
  'not_found',
  'validation_failed',
  'server_error',
] as const
export type ApiErrorCode = (typeof API_ERROR_CODES)[number]

export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: z.enum(API_ERROR_CODES),
    message: z.string(),
  }),
})
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>

/**
 * The draft stream (requirement A1): newline-delimited JSON, one event per line.
 *
 *   {"type":"start","draftId":"…","confidence":"high","reason":"…","sources":["pol_nda"]}
 *   {"type":"delta","text":"Hi Ada, "}
 *   …
 *   {"type":"done"}
 *
 * Confidence comes first so the badge shows while the text streams. A stream
 * that ends without "done" was dropped. Scripted mode (MSW) and a live model
 * behind a serverless function both speak this format.
 */
export const DraftStreamEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('start'),
    draftId: z.string().min(1),
    confidence: ConfidenceSchema,
    reason: z.string().min(1),
    sources: z.array(z.string().min(1)),
  }),
  z.object({ type: z.literal('delta'), text: z.string() }),
  z.object({ type: z.literal('done') }),
])
export type DraftStreamEvent = z.infer<typeof DraftStreamEventSchema>

export const DraftStreamQuerySchema = z.object({
  tone: DraftToneSchema.default('default'),
  /** Resume a dropped stream: skip this many characters of the draft. */
  from: z.coerce.number().int().min(0).default(0),
})
