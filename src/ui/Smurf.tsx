import { useTranslation } from 'react-i18next'
import type { Smurf } from '../core/smurf'
import { rankName } from './comparison/chosen'
import { Tip } from './Tip'

interface Props {
  smurf: Smurf | null
  /** For a player of a team: none of the accounts entered looks like the main one. */
  ofPlayer?: boolean
}

/** The level is low for the rank. spec: ACC-015, SCOUT-036 */
export function SmurfLabel({ smurf, ofPlayer = false }: Props) {
  const { t } = useTranslation()
  if (!smurf) return null
  const { sign, level, rank } = smurf
  const why = t(`smurf.${sign}.meaning`, { level, rank: rankName(t, rank) })
  return (
    <Tip className={`smurf ${sign}`} text={ofPlayer ? `${why} ${t('smurf.main')}` : why}>
      {t(`smurf.${sign}`)}
    </Tip>
  )
}
