import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { QUESTIONS, type Question } from '../../core/draft'
import { Portrait } from '../Champion'
import type { Short } from './short'

interface Props {
  short: Record<Question, Short>
  /** The open one. */
  ask: Question | null
  onAsk(ask: Question): void
  /** Stands behind the questions. */
  children: ReactNode
  attempt: string
}

/** The questions of a draft, each with its short answer. spec: DRAFT-001 */
export function Asks({ short, ask, onAsk, children, attempt }: Props) {
  const { t } = useTranslation()
  return (
    <section className="asks" aria-label={t('draft.asks')}>
      {QUESTIONS.map((each) => {
        const { title, answer, faces } = short[each]
        return (
          <button key={each} type="button" className="ask" data-ask={each} aria-pressed={ask === each} onClick={() => onAsk(each)}>
            <span className="faces">
              {faces.map((champion) => (
                <Portrait key={champion.id} champion={champion} attempt={attempt} />
              ))}
            </span>
            <span className="words">
              <span>{title}</span> <b>{answer}</b>
            </span>
          </button>
        )
      })}
      <div className="ask">{children}</div>
    </section>
  )
}
