import { useTranslation } from 'react-i18next'
import type { Held } from '../core/types'

/** Beside a champion the player does not want: the status that says so. spec: POOL-012, DRAFT-022.S1 */
export function HeldMark({ held }: { held: Held | undefined }) {
  const { t } = useTranslation()
  return held ? <span className="held">{t(`pool.status.${held}`)}</span> : null
}
