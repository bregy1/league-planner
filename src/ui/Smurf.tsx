import { createContext, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { besideSign, type PlayerSmurf, type Smurf } from '../core/smurf'
import { rankName } from './comparison/chosen'
import { wholeNumber } from './time'
import { Tip } from './Tip'
import { show } from './values'

/** The region of Windows, by which numbers are written whatever the language is. */
export const WindowsLocale = createContext('en')

/** What says so, and how sure that is. spec: ACC-015.S4 */
function useWhy() {
  const { t } = useTranslation()
  const locale = useContext(WindowsLocale)
  return ({ sign, level, wins }: Smurf) =>
    [
      level && t(`smurf.level.${level.sign}`, { level: level.level, rank: rankName(t, level.rank) }),
      wins && t('smurf.winRate', { rate: show(t, locale, 'winRate', (100 * wins.wins) / wins.games, 0), games: wholeNumber(locale, wins.games) }),
      t(`smurf.${sign}.meaning`),
    ]
      .filter(Boolean)
      .join(' ')
}

interface Props {
  smurf: Smurf | null
  /** For a player of a team: none of the accounts entered looks like the main one. */
  ofPlayer?: boolean
}

/** spec: ACC-015, SCOUT-036 */
export function SmurfLabel({ smurf, ofPlayer = false }: Props) {
  const { t } = useTranslation()
  const why = useWhy()
  if (!smurf) return null
  return (
    <Tip className={`smurf ${smurf.sign}`} text={ofPlayer ? `${why(smurf)} ${t('smurf.main')}` : why(smurf)}>
      {t(`smurf.${smurf.sign}`)}
    </Tip>
  )
}

/** At the name of a player: the label of the whole player, or a quieter one for a smurf account beside the main one. spec: SCOUT-036.S2 */
export function PlayerSmurfLabel({ smurf: { whole, beside } }: { smurf: PlayerSmurf }) {
  const { t } = useTranslation()
  const why = useWhy()
  if (whole) return <SmurfLabel smurf={whole} ofPlayer />
  if (beside.length === 0) return null
  return (
    <Tip className="smurf more" text={beside.map((each) => t('smurf.account', { name: each.name, why: why(each) })).join(' ')}>
      {t(`smurf.${besideSign(beside)}.more`)}
    </Tip>
  )
}
