import { useState } from 'react'
import { mainAccount } from '../core/smurf'
import type { TeamAccount } from '../core/team'

interface IconProps {
  icon: number | null
  name: string
  /** A missing picture is asked for again when this changes. */
  attempt: string
}
interface Props extends Omit<IconProps, 'icon'> {
  /** All accounts of the player. */
  accounts: Pick<TeamAccount, 'icon' | 'level' | 'rank' | 'solo'>[]
}

/**
 * The icon of the main account, as in the League client, or the first letter of the name in its place. It says nothing to
 * a screen reader, because the name stands beside it. spec: STAT-031
 */
export const PlayerIcon = ({ accounts, ...icon }: Props) => <Icon icon={mainAccount(accounts)?.icon ?? null} {...icon} />

export function Icon({ icon, name, attempt }: IconProps) {
  const [failed, setFailed] = useState<string>()
  const wanted = `${icon} ${attempt}`
  return icon === null || failed === wanted ? (
    <span className="playerIcon" aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
  ) : (
    <img className="playerIcon" src={`/icon/${icon}`} alt="" onError={() => setFailed(wanted)} />
  )
}
