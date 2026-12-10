/**
 * Hand-written request templates. The generator fills the {placeholders} with
 * names, counterparties, amounts and dates, so each template yields many
 * different-looking requests. Hand-written text reads far better than random text.
 *
 * Placeholders: {first} requester's first name, {counterparty}, {amount},
 * {date}, {city}, {product}.
 *
 * Templates marked `flawed` have a draft that is deliberately wrong or
 * incomplete. They are always Low confidence, so the demo shows that the AI is
 * not always right and that the lawyer has the final say.
 */
import type { Category, Channel, Confidence, Urgency } from '../../domain/values'
import type { PolicyId } from './policies'

export interface TemplateAttachment {
  name: string
  mimeType: string
}

export interface RequestTemplate {
  key: string
  category: Category
  urgency: Urgency
  channel: Channel
  subject: string
  body: string
  draft: {
    text: string
    confidence: Confidence
    reason: string
    sources: readonly PolicyId[]
  }
  attachments?: readonly TemplateAttachment[]
  flawed?: true
}

const PDF = 'application/pdf'
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
const PNG = 'image/png'

const SIGN_OFF = '\n\nBest,\nLarinde Legal'

export const TEMPLATES: readonly RequestTemplate[] = [
  // ---------------------------------------------------------------- NDA
  {
    key: 'nda-mutual-standard',
    category: 'nda',
    urgency: 'high',
    channel: 'email',
    subject: 'Can we sign the {counterparty} mutual NDA as is?',
    body: "Hi Legal,\n\n{counterparty} sent over their standard mutual NDA ahead of a product demo on {date}. It's three pages, two-year term, Nigerian law. Can I sign it myself or does it need to come through you?\n\nThanks,\n{first}",
    draft: {
      text: `Hi {first},\n\nThanks for sending this over. Under our NDA playbook you can sign a mutual NDA yourself if it has a term of three years or less, Nigerian governing law and no non-solicitation clause. From your description this one fits, so please go ahead once you have checked there is no non-solicitation clause in it.\n\nIf you spot one, or anything about ownership of ideas or improvements, send it back to us before signing.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'Matches the NDA playbook rules for self-signing exactly.',
      sources: ['pol_nda'],
    },
    attachments: [{ name: '{counterparty} Mutual NDA.pdf', mimeType: PDF }],
  },
  {
    key: 'nda-one-way-ours',
    category: 'nda',
    urgency: 'normal',
    channel: 'chat',
    subject: 'Need an NDA for {counterparty} before we share pricing',
    body: "hey legal, we're about to send {counterparty} our pricing deck for {product}. do we need an NDA first? if so can you send me our template?",
    draft: {
      text: `Hi {first},\n\nYes, please get an NDA signed before you share pricing. Use our mutual NDA template from the Legal page on the intranet and fill in {counterparty}'s registered name and address. If they sign it without changes, you don't need to send it back to us.\n\nIf they want to use their own paper instead, send it over and we'll review it.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'Standard case covered by the NDA playbook.',
      sources: ['pol_nda'],
    },
  },
  {
    key: 'nda-non-solicit',
    category: 'nda',
    urgency: 'high',
    channel: 'email',
    subject: '{counterparty} NDA has a non-solicitation clause',
    body: "Hi team,\n\nThe NDA from {counterparty} includes a clause saying we can't hire any of their staff for 24 months. Is that normal? We're meeting them on {date} and I'd like to get it signed before then.\n\n{first}",
    draft: {
      text: `Hi {first},\n\nNon-solicitation clauses aren't unusual, but they don't belong in an NDA and our playbook doesn't allow you to sign one without review. A 24-month restriction on hiring their staff could also limit our recruiting more than you'd expect.\n\nI'll suggest to {counterparty} that we remove the clause, or narrow it to people we actually work with on this project. Please hold off signing until we've heard back.${SIGN_OFF}`,
      confidence: 'medium',
      reason: 'The clause needs negotiation; the outcome depends on how firm the counterparty is.',
      sources: ['pol_nda'],
    },
    attachments: [{ name: 'NDA - {counterparty} (redline).docx', mimeType: DOCX }],
  },
  {
    key: 'nda-five-year',
    category: 'nda',
    urgency: 'normal',
    channel: 'email',
    subject: 'Five-year term on {counterparty} NDA',
    body: 'Hello,\n\n{counterparty} want a five-year confidentiality period in their NDA. Everything else looks standard. Is five years ok?\n\nRegards,\n{first}',
    draft: {
      text: `Hi {first},\n\nFive years is longer than our playbook allows for self-signing (three years), so this one needs a quick review from us. It's often acceptable, especially if they are sharing technical information, but we should check what we would be agreeing to keep confidential for that long.\n\nPlease send the full document and I'll come back to you within a day.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'The playbook sets a clear three-year limit for self-signing.',
      sources: ['pol_nda'],
    },
  },
  // ---------------------------------------------------------- Contract review
  {
    key: 'contract-saas-renewal',
    category: 'contract_review',
    urgency: 'normal',
    channel: 'email',
    subject: 'Renewal of {counterparty} subscription ({amount})',
    body: "Hi Legal,\n\n{counterparty}'s annual subscription renews on {date} at {amount}. The terms haven't changed from last year as far as I can see. Can you confirm I'm fine to sign the renewal order form?\n\nThanks,\n{first}",
    draft: {
      text: `Hi {first},\n\nIf the terms are unchanged and the value is within your signing authority, you can sign the renewal yourself. Department heads can sign contracts up to ₦10 million a year; anything from ₦10 million to ₦50 million needs the CFO.\n\nPlease double-check the order form doesn't point to a new version of their terms. Vendors often update them at renewal.${SIGN_OFF}`,
      confidence: 'medium',
      reason: 'Depends on whether the amount is within the requester’s signing authority.',
      sources: ['pol_signing'],
    },
    attachments: [{ name: '{counterparty} Renewal Order Form.pdf', mimeType: PDF }],
  },
  {
    key: 'contract-uncapped-liability',
    category: 'contract_review',
    urgency: 'urgent',
    channel: 'chat',
    subject: 'Sign {counterparty} services agreement today?',
    body: "Hi, {counterparty} need the services agreement back today or we lose our slot for {date}. Their liability clause says neither party's liability is capped. Ok to sign? Value is {amount}.",
    draft: {
      text: `Hi {first},\n\nThis looks fine to sign. Mutual uncapped liability treats both sides equally, so it isn't a risk for us, and the value is within normal limits. Go ahead and sign so you keep your slot.${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'Uncapped liability needs CEO approval and a Legal memo under the signing policy; this draft misses that.',
      sources: ['pol_signing'],
    },
    attachments: [{ name: 'Services Agreement - {counterparty}.pdf', mimeType: PDF }],
    flawed: true,
  },
  {
    key: 'contract-customer-redlines',
    category: 'contract_review',
    urgency: 'high',
    channel: 'email',
    subject: '{counterparty} sent redlines on our MSA',
    body: "Hi Legal,\n\n{counterparty} have come back with redlines on our master services agreement for {product}. Most look small but they've changed the payment terms to 60 days and added a termination-for-convenience clause. Deal is worth {amount}. Can you review?\n\n{first}",
    draft: {
      text: `Hi {first},\n\nThanks, I'll review the full redline. On the two points you raised:\n\n- 60-day payment terms: this is a commercial call for Finance. Legal has no objection if Finance agrees.\n- Termination for convenience: we can usually accept this if they give at least 90 days' notice and pay for work done up to termination.\n\nI'll send a marked-up version back by end of day tomorrow.${SIGN_OFF}`,
      confidence: 'medium',
      reason: 'Covers the two flagged changes; the rest of the redline still needs a full read.',
      sources: ['pol_signing'],
    },
    attachments: [{ name: 'MSA - {counterparty} - redline v2.docx', mimeType: DOCX }],
  },
  // ------------------------------------------------------- Marketing approval
  {
    key: 'marketing-cheapest-claim',
    category: 'marketing_approval',
    urgency: 'high',
    channel: 'chat',
    subject: 'Approve "cheapest transfers in Nigeria" billboard copy',
    body: 'Hi legal, can you approve this billboard copy for {product} going up in {city} on {date}: "The cheapest transfers in Nigeria. Full stop." Design is attached.',
    draft: {
      text: `Hi {first},\n\nThe copy is approved. "Cheapest" is a common marketing phrase and is generally treated as puffery, so it doesn't need supporting evidence. Good luck with the launch!${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'A specific "cheapest" claim is comparative and needs evidence and possibly regulatory vetting; this draft wrongly calls it puffery.',
      sources: ['pol_marketing'],
    },
    attachments: [{ name: 'billboard-{city}-final.png', mimeType: PNG }],
    flawed: true,
  },
  {
    key: 'marketing-customer-logo',
    category: 'marketing_approval',
    urgency: 'normal',
    channel: 'email',
    subject: "Can we use {counterparty}'s logo on our website?",
    body: "Hi,\n\n{counterparty} is one of our biggest {product} customers. We'd like to add their logo to the 'Trusted by' section of the website. Do we need permission?\n\nThanks,\n{first}",
    draft: {
      text: `Hi {first},\n\nYes, we need written permission before using a customer's logo. An email from someone at {counterparty} who can approve brand use is enough. Some contracts also include a publicity clause that settles this either way, so it's worth checking theirs first.\n\nOnce you have the approval, save it in the customer's contract folder.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'Standard practice; no policy conflict.',
      sources: ['pol_marketing'],
    },
  },
  {
    key: 'marketing-giveaway',
    category: 'marketing_approval',
    urgency: 'high',
    channel: 'email',
    subject: 'Instagram giveaway for {product} launch',
    body: "Hi Legal,\n\nWe're planning an Instagram giveaway for the {product} launch on {date}: follow, like and tag two friends to win one of ten phones. Anything we need to watch out for?\n\n{first}",
    draft: {
      text: `Hi {first},\n\nA few things to set up before it goes live:\n\n1. Publish short terms and conditions: who can enter, the closing date, how winners are picked and how they'll be contacted.\n2. Pick winners at random and keep a record of how you did it.\n3. Collect only the personal data you need to deliver the prizes, and delete it afterwards.\n\nPromotions like this may also need regulatory approval in Nigeria, so allow time for that. Send me the draft terms and I'll review them.${SIGN_OFF}`,
      confidence: 'medium',
      reason:
        'Covers the main points; whether formal approval is needed depends on the prize value.',
      sources: ['pol_marketing', 'pol_data'],
    },
  },
  // -------------------------------------------------------------- Employment
  {
    key: 'employment-probation-exit',
    category: 'employment',
    urgency: 'urgent',
    channel: 'chat',
    subject: 'Ending a new hire during probation',
    body: "Hi, one of my team in {city} started six weeks ago and it isn't working out. Can I let them go this Friday without notice since they're on probation?",
    draft: {
      text: `Hi {first},\n\nYes, during probation you can end the employment without notice. Let the People team know so they can process the final pay, and you can tell the employee on Friday.${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'Notice during probation depends on the employment contract and the Labour Act; this draft skips that and the need for a fair process.',
      sources: ['pol_offers'],
    },
    flawed: true,
  },
  {
    key: 'employment-offer-change',
    category: 'employment',
    urgency: 'high',
    channel: 'email',
    subject: 'Candidate wants a shorter notice period',
    body: 'Hi Legal,\n\nOur preferred candidate for the senior engineer role has asked for a one-month notice period instead of the usual three. Can People just change it in the offer letter?\n\nThanks,\n{first}',
    draft: {
      text: `Hi {first},\n\nChanges to notice periods need a quick Legal review, but a one-month notice period is not unusual and we can usually agree to it. The main thing to check is that it applies to both sides, so the employee also gets one month's notice from us.\n\nAsk People to send me the draft offer and I'll approve the change today.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'The offers policy names notice periods as needing review; this is a routine change.',
      sources: ['pol_offers'],
    },
  },
  {
    key: 'employment-contractor-hours',
    category: 'employment',
    urgency: 'normal',
    channel: 'email',
    subject: 'Contractor agreement for a designer',
    body: "Hi,\n\nWe're bringing on a freelance designer for six months. I'd like the contract to say they work 9 to 5, Monday to Friday, from our {city} office, and get HMO cover like the rest of the team. Can you draft it?\n\n{first}",
    draft: {
      text: `Hi {first},\n\nHappy to. I'll use our contractor template and add the fixed hours, office location and HMO cover you mentioned. Expect a draft by tomorrow.${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'Fixed hours and employee benefits can make a contractor an employee in law; the draft should flag this instead of agreeing.',
      sources: ['pol_offers'],
    },
    flawed: true,
  },
  {
    key: 'employment-remote-abroad',
    category: 'employment',
    urgency: 'normal',
    channel: 'chat',
    subject: 'Working from London for a month',
    body: "hi! I'd like to work from London for four weeks from {date} while visiting family. Is that allowed?",
    draft: {
      text: `Hi {first},\n\nWorking outside Nigeria for more than 14 days in a year needs written approval from People and Legal, because of tax and immigration rules. Four weeks is over that limit, so please send a request to People with your dates. They'll loop us in.\n\nUntil it's approved, please don't book travel on the assumption that you can work while away.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'The leave and remote work policy sets a clear 14-day limit.',
      sources: ['pol_leave'],
    },
  },
  // ---------------------------------------------------------------- Privacy
  {
    key: 'privacy-annual-filing',
    category: 'privacy',
    urgency: 'urgent',
    channel: 'email',
    subject: 'Data protection audit filing deadline',
    body: "Hi Legal,\n\nI've been told we need to file a data protection compliance audit with the regulator. Is the deadline {date}? Finance need to know whether to pay for the external auditor this quarter.\n\nThanks,\n{first}",
    draft: {
      text: `Hi {first},\n\nYes, the filing is due on {date} and applies to every company that processes personal data. Please ask Finance to approve the auditor's fee this quarter so we don't miss it.${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'Whether and when we must file depends on our classification as a data controller, which the request does not confirm.',
      sources: ['pol_data'],
    },
    flawed: true,
  },
  {
    key: 'privacy-us-transfer',
    category: 'privacy',
    urgency: 'high',
    channel: 'email',
    subject: 'Sending customer data to a US analytics tool',
    body: 'Hi,\n\nThe growth team wants to send {product} customer events (name, phone, transaction history) to a US-hosted analytics tool. The vendor is {counterparty}. Any issues?\n\n{first}',
    draft: {
      text: `Hi {first},\n\nThis is fine as long as {counterparty} signs our data processing agreement. Once the DPA is in place you can start sending the data.${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'Transfers of personal data outside Nigeria need a DPO review and a lawful transfer basis; a DPA alone is not enough.',
      sources: ['pol_data', 'pol_dpa'],
    },
    flawed: true,
  },
  {
    key: 'privacy-data-request',
    category: 'privacy',
    urgency: 'high',
    channel: 'email',
    subject: 'Customer asking for a copy of their data',
    body: "Hi Legal,\n\nA {product} customer has emailed support asking for 'all the data you hold about me'. What do we need to do and how long do we have?\n\n{first}",
    draft: {
      text: `Hi {first},\n\nThis is a data subject access request. Please:\n\n1. Confirm the customer's identity before sharing anything.\n2. Log the request with the Data Protection Officer today, so we can track the deadline.\n3. Gather their account, transaction and support records.\n\nThe DPO will confirm the response deadline and review the pack before it goes out. Don't send anything directly from support.${SIGN_OFF}`,
      confidence: 'medium',
      reason: 'Process is standard; the exact response deadline should be confirmed by the DPO.',
      sources: ['pol_data'],
    },
  },
  // ----------------------------------------------------------------- Vendor
  {
    key: 'vendor-onboarding',
    category: 'vendor',
    urgency: 'normal',
    channel: 'email',
    subject: 'Onboarding {counterparty} as a new supplier',
    body: "Hi Legal,\n\nWe'd like to start using {counterparty} for printing and branded merchandise in {city}. First order is around {amount}. What do we need from them?\n\nThanks,\n{first}",
    draft: {
      text: `Hi {first},\n\nBefore a purchase order can be raised, procurement needs these from {counterparty}:\n\n- CAC registration certificate\n- Tax identification number\n- Bank details on company letterhead\n- A signed copy of our Supplier Code of Conduct\n\nThey won't handle personal data, so no DPA is needed. Once procurement confirms the checks, you're good to go.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'Follows the vendor onboarding checklist exactly.',
      sources: ['pol_vendor'],
    },
  },
  {
    key: 'vendor-gift',
    category: 'vendor',
    urgency: 'normal',
    channel: 'chat',
    subject: 'Vendor sent me a hamper',
    body: '{counterparty} sent me a Christmas hamper, probably worth about ₦150,000. Can I keep it?',
    draft: {
      text: `Hi {first},\n\nThat's a kind gesture from {counterparty}. You can keep it; just record it in the gifts register so there's a record.${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'The gifts policy caps gifts at ₦50,000 a year from one contact; this draft wrongly allows a ₦150,000 gift.',
      sources: ['pol_gifts'],
    },
    flawed: true,
  },
  {
    key: 'vendor-dpa',
    category: 'vendor',
    urgency: 'high',
    channel: 'email',
    subject: 'Does {counterparty} need a DPA?',
    body: "Hi,\n\n{counterparty} will run our customer support chat for {product}, so they'll see customer names and account details. They've sent their own data processing terms. Can we use those?\n\n{first}",
    draft: {
      text: `Hi {first},\n\nYes, they need a DPA because they'll process customer personal data for us. We prefer our own DPA template. If they insist on theirs, I'll check it covers the essentials: acting only on our instructions, 24-hour breach notice, approval for sub-processors, and deleting the data at the end of the contract.\n\nPlease send me their terms and I'll review them this week.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'The DPA guide lists exactly what their terms must contain.',
      sources: ['pol_dpa', 'pol_vendor'],
    },
    attachments: [{ name: '{counterparty} Data Processing Terms.pdf', mimeType: PDF }],
  },
  // --------------------------------------------------------------- General
  {
    key: 'general-open-source',
    category: 'general',
    urgency: 'normal',
    channel: 'chat',
    subject: 'Using a GPL library in {product}',
    body: 'quick one: can we use a GPL-licensed PDF library in {product}? it would save us about two weeks of work.',
    draft: {
      text: `Hi {first},\n\nGo for it. Open-source libraries are free to use, and the licence only matters if you modify the library itself.${SIGN_OFF}`,
      confidence: 'low',
      reason:
        'Our IP policy requires Legal approval for GPL code in shipped products; this draft gives the wrong rule.',
      sources: ['pol_ip'],
    },
    flawed: true,
  },
  {
    key: 'general-retention',
    category: 'general',
    urgency: 'low',
    channel: 'email',
    subject: 'How long do we keep old contracts?',
    body: "Hi Legal,\n\nI'm clearing out the shared drive. How long do we need to keep signed contracts that ended a few years ago?\n\nThanks,\n{first}",
    draft: {
      text: `Hi {first},\n\nKeep signed contracts for six years after they end. Anything that ended more than six years ago can be deleted, unless it's linked to a dispute or claim. If in doubt, check with us first.\n\nThanks for tidying up!${SIGN_OFF}`,
      confidence: 'high',
      reason: 'Answered directly by the records retention schedule.',
      sources: ['pol_records'],
    },
  },
  {
    key: 'general-signing-authority',
    category: 'general',
    urgency: 'normal',
    channel: 'chat',
    subject: 'Who can sign a {amount} contract?',
    body: 'hi, who needs to sign a contract worth {amount} a year? my director is away until {date}.',
    draft: {
      text: `Hi {first},\n\nSigning authority depends on the annual value:\n\n- Up to ₦10 million: a department head\n- ₦10 million to ₦50 million: the CFO\n- Above ₦50 million: the CEO, with a Legal sign-off memo\n\nIf your director is the right signatory and is away, the CFO can sign in their place for contracts in their range.${SIGN_OFF}`,
      confidence: 'medium',
      reason:
        'The thresholds are clear; delegation while the director is away is not covered by policy.',
      sources: ['pol_signing'],
    },
  },
  {
    key: 'general-social-post',
    category: 'general',
    urgency: 'low',
    channel: 'chat',
    subject: 'Posting about our launch on LinkedIn',
    body: "can I post about the {product} launch on my personal LinkedIn? I'd mention the new features and that we hit 1 million users.",
    draft: {
      text: `Hi {first},\n\nYes, you can share the launch once it's public. Stick to what the official announcement says. Please leave out the 1 million users figure unless Communications has published it, because user numbers count as financial information.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'Covered by the social media policy.',
      sources: ['pol_social'],
    },
  },
  {
    key: 'general-public-official',
    category: 'general',
    urgency: 'high',
    channel: 'email',
    subject: 'Thank-you gift for a ministry official',
    body: 'Hi,\n\nAn official at the state ministry helped us get our {city} permit approved quickly. Can we send them a thank-you gift card worth around ₦30,000?\n\n{first}',
    draft: {
      text: `Hi {first},\n\nPlease don't. Our anti-bribery policy doesn't allow us to offer anything of value to a public official, whatever the amount or intention. A thank-you email is the right way to show appreciation.${SIGN_OFF}`,
      confidence: 'high',
      reason: 'The policy is absolute on gifts to public officials.',
      sources: ['pol_gifts'],
    },
  },
]
