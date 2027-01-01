import type { TFunction } from 'i18next'

/** How the own team is called where the app names it. In sentences it stays "we". spec: SCOUT-003.S4, SCOUT-025.S3 */
export const ownName = (t: TFunction, name: string | undefined) => name?.trim() || t('teams.own')
