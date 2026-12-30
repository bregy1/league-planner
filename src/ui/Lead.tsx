import { useTranslation } from 'react-i18next'
import type { ComparedNumber, KeyNumber, Measure } from '../core/types'
import { count, wholeNumber } from './time'
import { Tip } from './Tip'
import { Difference, ScoreLine, show } from './values'

interface Props {
  wins: number
  losses: number
  numbers: (KeyNumber | ComparedNumber)[]
  locale: string
}

/** One large number to begin with, and the others next to it. spec: STAT-003, STAT-004, STAT-016 */
export function Lead({ wins, losses, numbers, locale }: Props) {
  const { t } = useTranslation()
  const [winRate, ...others] = numbers
  const games = wins + losses
  return (
    <section className="lead" aria-label={t('stat.numbers')}>
      <div className="big">
        <Term name="winRate" value={valueOf(winRate!)} locale={locale} />
        <p>
          <Tip className="term" text={t('stat.record.meaning')}>
            <span>{t('stat.record')}</span> <strong>{`${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}`}</strong>
          </Tip>
          <Comparison number={winRate!} games={games} locale={locale} />
        </p>
      </div>
      <div className="numbers">
        {others.map((number) => (
          <div key={number.measure}>
            <Term name={number.measure} value={valueOf(number)} locale={locale} />
            {number.score && (
              <small className="perGame">
                <ScoreLine score={number.score} digits={1} locale={locale} /> {t('stat.perGame')}
              </small>
            )}
            <Comparison number={number} games={games} locale={locale} />
          </div>
        ))}
      </div>
    </section>
  )
}

const valueOf = (number: KeyNumber | ComparedNumber) => ('all' in number ? number.all : number.value)

function Term({ name, value, locale }: { name: Measure; value: number | null; locale: string }) {
  const { t } = useTranslation()
  return (
    <Tip className="term" text={t(`stat.${name}.meaning`)}>
      <span>{t(`stat.${name}`)}</span> <strong>{show(t, locale, name, value)}</strong>
    </Tip>
  )
}

/** Next to the last 20 games, or next to the average over all champions. spec: STAT-004, STAT-009.S2, STAT-009.S3, STAT-016 */
function Comparison({ number, games, locale }: { number: KeyNumber | ComparedNumber; games: number; locale: string }) {
  const { t } = useTranslation()
  const { measure, digits, difference } = number
  if (valueOf(number) === null) return <small>{t('stat.unknown')}</small>
  const [label, other] = 'all' in number ? [t('stat.last20'), number.last] : [t('champion.average'), number.average]
  return (
    <small>
      {other !== null && (
        <>
          <span className="with">{label}</span> <span className="mono">{show(t, locale, measure, other)}</span>{' '}
        </>
      )}
      {difference === null ? t('stat.tooFewGames') : <Difference value={difference} digits={digits} locale={locale} />}
      {number.games < games && (
        <span className="part">{t('stat.part', { n: wholeNumber(locale, number.games), ...count(locale, games, 'all') })}</span>
      )}
    </small>
  )
}
