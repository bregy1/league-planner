import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { regionOf } from '../../core/regions'
import { shownName } from '../../core/rules'
import type { Account } from '../../core/types'
import { PlayerIcon } from '../PlayerIcon'
import { wholeNumber } from '../time'
import { ViewSwitch, type StrengthsView } from './AllAccounts'
import { ManySymbol, OnlyAccount } from './Combined'

interface Props {
  accounts: Account[]
  /** The name of the player, on the profile of a player of a team. */
  name?: string
  attempt: string
  locale: string
  onOnly(id: string): void
  /** All accounts stand side by side below. */
  all?: boolean
  /** The player of a team whose profile this is. */
  player?: string
  strengths?: StrengthsView
}

/** The name that was clicked goes, so the keyboard goes on from the title. */
export function toTitle() {
  document.querySelector('.page')?.scrollTo({ top: 0 })
  const titles = [...document.querySelectorAll<HTMLElement>('.page h1')]
  titles.find((title) => title.checkVisibility())?.focus({ preventScroll: true })
}

/** Who a profile is about: one account with its level, or several of them together, and what there is about them. spec: STAT-028, STAT-037.S1, STAT-037.S6, STAT-038 */
export function ProfileName({ accounts, name, attempt, locale, onOnly, all = false, player, strengths }: Props) {
  const { t } = useTranslation()
  const ticked = accounts.filter(({ selected }) => selected)
  const views = <ViewSwitch several={accounts.length > 1} {...{ player, strengths }} />
  if (ticked.length === 0) return <div className="profileName">{views}</div>
  const many = (
    <span className="playerIcon many" aria-hidden="true">
      <ManySymbol />
    </span>
  )
  if (all) {
    return (
      <div className="profileName">
        {many}
        <div>
          <strong>{name ?? t('profile.accounts.mine')}</strong>
          <small>{t('profile.accounts.ticked', { n: wholeNumber(locale, ticked.length), all: wholeNumber(locale, accounts.length) })}</small>
        </div>
        {views}
      </div>
    )
  }
  if (ticked.length > 1) {
    return (
      <div className="profileName">
        {many}
        <div>
          <strong>{name ?? t('profile.combined')}</strong>
          <span className="combined">{t('profile.combined.of', { n: wholeNumber(locale, ticked.length), all: wholeNumber(locale, accounts.length) })}</span>
          <small>
            {name && `${t('profile.combined')}: `}
            {ticked.map(({ id }, i) => (
              <Fragment key={id}>
                {i > 0 && ', '}
                <OnlyAccount {...{ id, accounts, onOnly }} />
              </Fragment>
            ))}
          </small>
        </div>
        {views}
      </div>
    )
  }
  const account = ticked[0]!
  const own = shownName(account.id, accounts)
  const title = name ?? own
  return (
    <div className="profileName">
      <PlayerIcon accounts={ticked} attempt={attempt} name={title} />
      <div>
        <strong>{title}</strong>
        <span className="level" title={account.level === null ? t('profile.level.unknown') : undefined}>
          {t('profile.level', { level: account.level ?? t('source.none') })}
        </span>
        <small>{[...(own === title ? [] : [own]), regionOf(account.region).name].join(' · ')}</small>
      </div>
      {views}
    </div>
  )
}
