/**
 * Fixed value sets from the PRD's data model.
 *
 * Each set is a readonly tuple, so Zod can build an enum from it and the order
 * is the order shown in menus. Labels live next to the values so every part of
 * the UI spells them the same way.
 */

export const REQUEST_STATUSES = ['new', 'in_progress', 'waiting', 'replied', 'done'] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'New',
  in_progress: 'In progress',
  waiting: 'Waiting on requester',
  replied: 'Replied',
  done: 'Done',
}

export const CATEGORIES = [
  'contract_review',
  'nda',
  'marketing_approval',
  'employment',
  'privacy',
  'vendor',
  'general',
] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_LABELS: Record<Category, string> = {
  contract_review: 'Contract review',
  nda: 'NDA',
  marketing_approval: 'Marketing approval',
  employment: 'Employment',
  privacy: 'Privacy and data',
  vendor: 'Vendor',
  general: 'General question',
}

/** Ordered from most to least urgent, which is also the sort order. */
export const URGENCIES = ['urgent', 'high', 'normal', 'low'] as const
export type Urgency = (typeof URGENCIES)[number]

export const URGENCY_LABELS: Record<Urgency, string> = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
  low: 'Low',
}

/** Response deadline for each urgency, counted from when the request arrives. */
export const RESPONSE_DEADLINE_HOURS: Record<Urgency, number> = {
  urgent: 4,
  high: 24,
  normal: 72,
  low: 120,
}

export const CHANNELS = ['email', 'chat'] as const
export type Channel = (typeof CHANNELS)[number]

export const CHANNEL_LABELS: Record<Channel, string> = {
  email: 'Email',
  chat: 'Chat',
}

export const MESSAGE_KINDS = ['reply', 'note'] as const
export type MessageKind = (typeof MESSAGE_KINDS)[number]

export const CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const
export type Confidence = (typeof CONFIDENCE_LEVELS)[number]

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
}

export const DRAFT_STATES = ['streaming', 'ready', 'stopped', 'failed'] as const
export type DraftState = (typeof DRAFT_STATES)[number]

/** Tones for regenerating a draft (requirement A5). "default" is the first draft. */
export const DRAFT_TONES = ['default', 'shorter', 'formal', 'plain'] as const
export type DraftTone = (typeof DRAFT_TONES)[number]

export const DRAFT_TONE_LABELS: Record<DraftTone, string> = {
  default: 'Default',
  shorter: 'Shorter',
  formal: 'More formal',
  plain: 'Plain English',
}

export const PERSON_ROLES = ['lawyer', 'requester'] as const
export type PersonRole = (typeof PERSON_ROLES)[number]

/** Legal holds the lawyers; the other six hold the requesters. */
export const DEPARTMENTS = [
  'legal',
  'sales',
  'marketing',
  'engineering',
  'people',
  'finance',
  'operations',
] as const
export type Department = (typeof DEPARTMENTS)[number]

export const DEPARTMENT_LABELS: Record<Department, string> = {
  legal: 'Legal',
  sales: 'Sales',
  marketing: 'Marketing',
  engineering: 'Engineering',
  people: 'People',
  finance: 'Finance',
  operations: 'Operations',
}

/** Tags a lawyer can add to a request. "complex" is used in scenario 3. */
export const REQUEST_TAGS = ['complex'] as const
export type RequestTag = (typeof REQUEST_TAGS)[number]
