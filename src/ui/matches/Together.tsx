import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { FixturesPage } from '../../core/fixture'
import { Portrait } from '../Champion'
import { count, wholeNumber } from '../time'

/** So many of the champions we picked most are shown. */
const MOST = 4

/** spec: MATCH-007 */
export function Together({ together: { won, games, picked }, attempt, locale }: { together: FixturesPage['together']; attempt: string; locale: string }) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <section aria-labelledby={id}>
      <h2 id={id}>{t('matches.together')}</h2>
      <ul className="stats">
        <li>
          <span>
            <b className="number">{t('matches.together.of', { won: wholeNumber(locale, won), n: wholeNumber(locale, games) })}</b>
            <small>{t('matches.together.won')}</small>
          </span>
        </li>
        {picked.slice(0, MOST).map(({ champion, games, won }) => (
          <li key={champion.id}>
            <Portrait champion={champion} attempt={attempt} />
            <span>
              <b>{champion.name}</b>
              <small>{t('matches.together.picked', { ...count(locale, games), won: wholeNumber(locale, won) })}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
