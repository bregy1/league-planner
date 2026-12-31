import { useTranslation } from 'react-i18next'
import { shownName } from '../../core/rules'
import type { Account } from '../../core/types'
import { wholeNumber } from '../time'
import { Tip } from '../Tip'

/** What stands for several accounts: sheets on top of each other. */
export function ManySymbol() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 3l7 3.6-7 3.6-7-3.6z" />
      <path d="M3 10.2l7 3.6 7-3.6M3 13.6l7 3.6 7-3.6" />
    </svg>
  )
}

interface MarkProps {
  ticked: Account[]
  locale: string
  /** In the box of the ranks, which cannot be added up. */
  ranks?: boolean
}

/** In the head of a box: its data is that of several accounts. Nothing for a single one. spec: STAT-037.S7, STAT-037.S8 */
export function CombinedMark({ ticked, locale, ranks = false }: MarkProps) {
  const { t } = useTranslation()
  if (ticked.length < 2) return null
  return (
    <Tip className="combined" text={ticked.map(({ id }) => shownName(id, ticked)).join(', ')}>
      <ManySymbol />
      {t(ranks ? 'profile.combined.ranks' : 'profile.combined.mark', { n: wholeNumber(locale, ticked.length) })}
    </Tip>
  )
}

/** The name of an account, which leads to this account alone. spec: STAT-037.S5 */
export function OnlyAccount({ id, accounts, onOnly }: { id: string; accounts: Account[]; onOnly(id: string): void }) {
  const { t } = useTranslation()
  const name = shownName(id, accounts)
  return (
    <button className="onlyAccount" type="button" title={t('profile.only', { name })} onClick={() => onOnly(id)}>
      {name}
    </button>
  )
}
