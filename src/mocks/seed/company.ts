/**
 * The fictional company the demo is set in. Every name, company and email in
 * the seed data is invented; emails use the reserved .example domain so none
 * can reach a real inbox.
 */
export const COMPANY = {
  name: 'Larinde Technologies',
  shortName: 'Larinde',
  emailDomain: 'larinde.example',
  description: 'A 400-person payments and logistics software company based in Lagos',
} as const

/** Fictional counterparties: vendors, customers and partners. */
export const COUNTERPARTIES = [
  'Kanem Freight Ltd',
  'Oduduwa Cloud Services',
  'Lekki Data Systems',
  'Ajah Print House',
  'Benue Agro Exports',
  'Ikoyi Media Partners',
  'Calabar Solar Works',
  'Tiv Valley Foods',
  'Ogun Packaging Co',
  'Sapele Fleet Leasing',
  'Owerri Health Tech',
  'Bauchi Mobile Labs',
  'Ilorin Learning Hub',
  'Zaria Software Studio',
  'Epe Fintech Partners',
  'Brightline Analytics',
] as const

export const CITIES = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Kano', 'Enugu'] as const

export const PRODUCTS = [
  'Larinde Pay',
  'Larinde Fleet',
  'Larinde Payroll',
  'the merchant app',
] as const
