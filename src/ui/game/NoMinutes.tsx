import { useTranslation } from 'react-i18next'
import type { MinutesOfGame } from './useMinutes'

/** Why there are no minutes, in the place of what they would show. spec: GAME-006 */
export function NoMinutes({ state, again }: Omit<MinutesOfGame, 'state' | 'course'> & { state: 'asking' | 'noKey' | 'gone' | 'failed' }) {
  const { t } = useTranslation()
  return (
    <div className="gd-none">
      <p role="status">{t(`game.minutes.${state}`)}</p>
      {state === 'failed' && (
        <button type="button" onClick={again}>
          {t('data.tryAgain')}
        </button>
      )}
    </div>
  )
}
