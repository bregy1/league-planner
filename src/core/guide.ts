import type { Role } from './match'

const GUIDE_ROLES: Record<Role, string> = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'mid', BOTTOM: 'adc', UTILITY: 'support' }

/**
 * The guide for a champion at Skill Capped. Nothing but letters, digits and these roles can get into the address.
 * `key`: the name in the addresses of Data Dragon, such as MonkeyKing for Wukong. spec: CNTR-014.S1
 */
export const guideAddress = (key: string, role: Role) =>
  `https://www.skill-capped.com/lol/guides/builds/${key.toLowerCase().replace(/[^a-z0-9]/g, '')}/${GUIDE_ROLES[role]}`
