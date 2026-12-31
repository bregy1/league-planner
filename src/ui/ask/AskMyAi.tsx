import { useTranslation } from 'react-i18next'
import type { Asking } from '../../core/ask'
import { useNow } from '../useNow'
import { AiSign } from './AiSign'

const clock = (ms: number) => {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** While the own AI writes: for how long, and the way out. spec: ASK-008.S2 */
export function Writing({ model, since, onCancel }: Extract<Asking, { kind: 'writing' }> & { onCancel(): void }) {
  const { t } = useTranslation()
  const now = useNow(1_000)
  return (
    <div className="ask-writing">
      <AiSign />
      <span role="status">{t('ask.ai.writing', { model })}</span>
      <span className="mono">{clock(now - since)}</span>
      <button type="button" className="end" onClick={onCancel}>
        {t('ask.ai.cancel')}
      </button>
    </div>
  )
}

/** Why there is no analysis. Copy and paste is always there. spec: ASK-008.S5 */
export function Failed({ model, problem, said }: Extract<Asking, { kind: 'failed' }>) {
  const { t } = useTranslation()
  return (
    <div className="ask-error" role="alert">
      <b>{t('ask.ai.failed', { model })}</b>
      <p>
        {t(`ai.problem.${problem}`)} {said && t('ai.said', { said })}
      </p>
      <p>{t('ask.ai.instead')}</p>
    </div>
  )
}
