import { useTranslation } from 'react-i18next'
import type { Rank } from '../core/types'
import { rankName } from './comparison/chosen'

/** The year of an old rank, dimmed. Nothing for one of this season. spec: STAT-033.S5 */
export function OldYear({ rank }: { rank: Rank | null | undefined }) {
  const { t } = useTranslation()
  return rank?.year ? <span className="oldYear"> {t('rank.old', { year: rank.year })}</span> : null
}

/** "Diamond II", with its year when it is an old one. */
export function RankName({ rank }: { rank: Rank | null | undefined }) {
  const { t } = useTranslation()
  return (
    <>
      {rankName(t, rank && { ...rank, year: undefined })}
      <OldYear rank={rank} />
    </>
  )
}
