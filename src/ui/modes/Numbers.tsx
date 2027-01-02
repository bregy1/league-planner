import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export interface BigNumber {
  text: string
  value: string
  /** What stands below it. */
  below?: ReactNode
  /** So that its name stands below it. */
  long?: boolean
  /** Better or worse than the middle. */
  colour?: string
}

/** One large number over the picture, and the others next to it, as on the profile. */
export function Numbers({ big, others }: { big: BigNumber; others: BigNumber[] }) {
  const { t } = useTranslation()
  return (
    <section className="lead" aria-label={t('stat.numbers')}>
      <div className={big.long ? 'big mo-long' : 'big'}>
        <div className="term">
          <span>{big.text}</span> <strong className={big.colour}>{big.value}</strong>
        </div>
        {big.below && <p>{big.below}</p>}
      </div>
      {others.length > 0 && (
        <div className="numbers">
          {others.map(({ text, value, below }) => (
            <div key={text}>
              <div className="term">
                <span>{text}</span> <strong>{value}</strong>
              </div>
              {below && <small>{below}</small>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
