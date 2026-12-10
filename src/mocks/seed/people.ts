import type { Person } from '../../domain/schemas'
import type { Department } from '../../domain/values'
import { COMPANY } from './company'
import type { Random } from './random'

/** The signed-in lawyer in the demo. "Assigned to me" means assigned to her. */
export const CURRENT_USER_ID = 'per_ada'

/**
 * Initials avatar backgrounds. Each one keeps white initials at 4.5:1 or better.
 */
const AVATAR_COLOURS = [
  '#3451c6',
  '#1f7a3d',
  '#8a5300',
  '#b42318',
  '#6d3fc0',
  '#0f6e7a',
  '#9b2c6f',
  '#55602a',
] as const

const LAWYERS: readonly Omit<Person, 'email'>[] = [
  {
    id: CURRENT_USER_ID,
    name: 'Ada Okafor',
    role: 'lawyer',
    department: 'legal',
    avatarColour: '#3451c6',
  },
  {
    id: 'per_bisi',
    name: 'Bisi Adeyemi',
    role: 'lawyer',
    department: 'legal',
    avatarColour: '#0f6e7a',
  },
  {
    id: 'per_ibrahim',
    name: 'Ibrahim Musa',
    role: 'lawyer',
    department: 'legal',
    avatarColour: '#6d3fc0',
  },
]

// prettier-ignore
const FIRST_NAMES = [
  'Tolu', 'Chinedu', 'Amina', 'Emeka', 'Funmi', 'Yusuf', 'Ngozi', 'Kunle', 'Zainab', 'Obinna',
  'Bukola', 'Musa', 'Ifeoma', 'Segun', 'Hauwa', 'Uche', 'Kemi', 'Abdullahi', 'Chiamaka', 'Femi',
  'Halima', 'Nnamdi', 'Yemi', 'Aisha', 'Ikenna', 'Temitope', 'Sani', 'Adaeze', 'Damilola', 'Efosa',
  'Ekaette', 'Tamuno', 'Osaze', 'Nkechi', 'Bayo', 'Fatima', 'Chukwudi', 'Ronke', 'Garba', 'Oluchi',
] as const

// prettier-ignore
const LAST_NAMES = [
  'Adebayo', 'Okonkwo', 'Bello', 'Nwosu', 'Balogun', 'Abubakar', 'Eze', 'Ogunleye', 'Danjuma',
  'Obi', 'Lawal', 'Chukwu', 'Afolabi', 'Ibrahim', 'Okeke', 'Olawale', 'Usman', 'Nwachukwu',
  'Ige', 'Edet', 'Osagie', 'Briggs', 'Ekpo', 'Oyelaran', 'Mohammed', 'Anyanwu', 'Adeleke',
] as const

/** 40 requesters across six departments, weighted towards the busiest. */
const REQUESTER_DEPARTMENTS: readonly Department[] = [
  ...Array<Department>(10).fill('sales'),
  ...Array<Department>(7).fill('marketing'),
  ...Array<Department>(8).fill('engineering'),
  ...Array<Department>(5).fill('people'),
  ...Array<Department>(4).fill('finance'),
  ...Array<Department>(6).fill('operations'),
]

function toEmail(name: string): string {
  const local = name.toLowerCase().replace(/[^a-z]+/g, '.')
  return `${local}@${COMPANY.emailDomain}`
}

export function generatePeople(random: Random): Person[] {
  const lawyers: Person[] = LAWYERS.map((lawyer) => ({ ...lawyer, email: toEmail(lawyer.name) }))

  const usedNames = new Set(lawyers.map((lawyer) => lawyer.name))
  const requesters = REQUESTER_DEPARTMENTS.map((department, index): Person => {
    // First names are used in order so all 40 appear once; last names are random.
    const first = FIRST_NAMES[index % FIRST_NAMES.length] ?? 'Tolu'
    let name = `${first} ${random.pick(LAST_NAMES)}`
    while (usedNames.has(name)) name = `${first} ${random.pick(LAST_NAMES)}`
    usedNames.add(name)

    return {
      id: `per_${String(index + 1).padStart(3, '0')}`,
      name,
      email: toEmail(name),
      role: 'requester',
      department,
      avatarColour: random.pick(AVATAR_COLOURS),
    }
  })

  return [...lawyers, ...requesters]
}
