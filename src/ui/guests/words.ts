import type { TFunction } from 'i18next'
import type { GuestLoad, GuestResult, Stay } from '../../core/guest'
import { ADD_PROBLEM, isTyped } from '../AddAccount'
import { timeLeft } from '../teams/progress'
import { count, wholeNumber } from '../time'

type Wrong = Extract<GuestResult, { ok: false }>

/** Why nobody was added. `typed`: something else has to be entered. spec: LOOK-001.S2, LOOK-001.S3, LOOK-006 */
export function wrongOf(t: TFunction, wrong: Wrong): { text: string; typed: boolean } {
  if (wrong.reason === 'mine') return { text: t('guests.mine', { name: wrong.name }), typed: false }
  return { text: wrong.reason === 'existed' ? t('guests.account.existed') : t(ADD_PROBLEM[wrong.reason], { n: wrong.seconds }), typed: isTyped(wrong) }
}

/** "66 of 100 games loaded". spec: LOOK-001.S1 */
export const loadedOf = (t: TFunction, locale: string, { loaded, open, unlisted }: GuestLoad) =>
  unlisted && open === 0 ? t('guests.loading.list') : t('guests.loading', { n: wholeNumber(locale, loaded), all: wholeNumber(locale, loaded + open) })

export const leftOf = (t: TFunction, locale: string, { left }: Extract<Stay, { kept: false }>) => (left === 0 ? t('guests.left.today') : t('guests.left', count(locale, left)))

/** What it waits for, or when it is done. */
export const untilOf = (t: TFunction, { waiting, doneAt }: GuestLoad, now: number) =>
  waiting ? t(`teams.wait.${waiting}`) : doneAt !== null ? `${timeLeft(t, doneAt, now)}. ${t('guests.loading.limit')}` : null
