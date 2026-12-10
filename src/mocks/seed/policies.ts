import type { PolicyDoc } from '../../domain/schemas'

/**
 * Twelve fictional internal policies that drafts cite as sources
 * (requirement A6). They are written to sound like a real legal team's
 * guidance, but they are demo content, not legal advice.
 */
export const POLICY_DOCS = [
  {
    id: 'pol_nda',
    title: 'NDA playbook',
    excerpt:
      'Mutual NDAs on our template, or on a counterparty template with a term of up to three years, Nigerian governing law and no non-solicitation clause, may be signed by a department head without legal review. Anything else comes to Legal. Never accept a clause that assigns us ownership of their improvements or them ownership of ours.',
  },
  {
    id: 'pol_signing',
    title: 'Contract signing authority',
    excerpt:
      'Contracts up to ₦10 million a year may be signed by a department head. Contracts from ₦10 million to ₦50 million need the CFO. Anything above ₦50 million, or any contract with uncapped liability, needs the CEO and a Legal sign-off memo.',
  },
  {
    id: 'pol_vendor',
    title: 'Vendor onboarding policy',
    excerpt:
      'New vendors must pass procurement checks before a purchase order is raised: CAC registration, tax identification number, bank details on company letterhead, and a signed copy of our Supplier Code of Conduct. Vendors that will handle personal data also need a data processing agreement.',
  },
  {
    id: 'pol_data',
    title: 'Data protection policy',
    excerpt:
      'We process personal data only for a stated purpose and keep it no longer than that purpose needs. New uses of customer data, and any transfer of personal data outside Nigeria, must be reviewed by Legal and the Data Protection Officer before work starts. This policy is aligned with the Nigeria Data Protection Act 2023.',
  },
  {
    id: 'pol_dpa',
    title: 'Data processing agreement guide',
    excerpt:
      'Use our DPA template whenever a vendor processes personal data for us. The vendor must act only on our instructions, keep the data confidential, report a breach to us within 24 hours, and delete or return the data at the end of the contract. Sub-processors need our written approval.',
  },
  {
    id: 'pol_marketing',
    title: 'Marketing claims guide',
    excerpt:
      'Every factual claim in an ad must be true and provable on the day it runs: keep the evidence on file. Comparative claims ("faster than", "cheapest") need Legal review. Advertising in Nigeria may need regulatory vetting before publication, so allow at least two weeks for any paid campaign.',
  },
  {
    id: 'pol_offers',
    title: 'Offer letters and employment contracts',
    excerpt:
      'Use the People team templates for all offers. Changes to notice periods, restraint clauses or equity terms need Legal review. Probation is three months for all roles. Contractor agreements must not include employee benefits or fixed working hours, or the contractor may be treated as an employee.',
  },
  {
    id: 'pol_leave',
    title: 'Leave and remote work policy',
    excerpt:
      'Employees receive 20 working days of annual leave and may work remotely within Nigeria up to three days a week. Working from outside Nigeria for more than 14 days in a year needs written approval from People and Legal, because of tax and immigration rules.',
  },
  {
    id: 'pol_gifts',
    title: 'Gifts and anti-bribery policy',
    excerpt:
      'Employees may accept gifts or hospitality worth up to ₦50,000 a year from any one business contact and must record anything above ₦20,000 in the gifts register. Never offer anything of value to a public official. Facilitation payments are prohibited, however small.',
  },
  {
    id: 'pol_social',
    title: 'Social media policy',
    excerpt:
      'Only the Communications team speaks for Larinde on social media. Employees may say where they work, but must not share customer information, unreleased products or financial results, and must make clear that personal posts are their own views.',
  },
  {
    id: 'pol_ip',
    title: 'Intellectual property and open source policy',
    excerpt:
      'Code and content created by employees for Larinde belong to Larinde. Open-source libraries under permissive licences (MIT, Apache 2.0, BSD) may be used freely. Copyleft licences (GPL, AGPL) need Legal approval before use in any product we ship.',
  },
  {
    id: 'pol_records',
    title: 'Records retention schedule',
    excerpt:
      'Keep signed contracts for six years after they end, financial records for six years, employee files for six years after employment ends and customer KYC records for five years after the relationship ends. Recruitment records for unsuccessful candidates are deleted after 12 months.',
  },
] as const satisfies readonly PolicyDoc[]

export type PolicyId = (typeof POLICY_DOCS)[number]['id']
