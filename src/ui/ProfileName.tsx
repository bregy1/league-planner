import { useTranslation } from 'react-i18next'
import { shownName } from '../core/rules'
import { mainAccount } from '../core/smurf'
import type { Account } from '../core/types'
import { PlayerIcon } from './PlayerIcon'

interface Props {
  /** The ticked ones, at least one. */
  accounts: Account[]
  /** The name of the player, on the profile of somebody else. Else the name of the main account stands there. */
  name?: string
  attempt: string
}

/** Who a profile is about, and how experienced they are. spec: STAT-028 */
export function ProfileName({ accounts, name, attempt }: Props) {
  const { t } = useTranslation()
  const main = mainAccount(accounts) ?? accounts[0]!
  const others = accounts.filter(({ id }) => id !== main.id).map(({ id }) => shownName(id, accounts))
  return (
    <div className="profileName">
      <PlayerIcon {...{ accounts, attempt }} name={name ?? main.name} />
      <strong>{name ?? shownName(main.id, accounts)}</strong>
      <span className="level" title={main.level === null ? t('profile.level.unknown') : undefined}>
        {t('profile.level', { level: main.level ?? t('source.none') })}
      </span>
      {!name && others.length > 0 && <small>{t('profile.with', { names: others.join(', ') })}</small>}
    </div>
  )
}
