import { useTranslation } from 'react-i18next'
import { GOAL, type Champion as ChampionData, type Suggestion } from '../core/types'
import { Box } from './Box'
import { Champion } from './Champion'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { date, wholeNumber } from './time'

interface Props {
  suggestions: Suggestion[]
  /** An opponent may never have been played, so there is no page about it. */
  isPlayed(champion: ChampionData): boolean
  onChampion(champion: ChampionData): void
  attempt: string
  locale: string
}

/** spec: POOL-008 */
export function Suggestions({ suggestions, isPlayed, onChampion, attempt, locale }: Props) {
  const { t } = useTranslation()
  const why = ({ reason, wins, losses, lastAt }: Suggestion) =>
    t(`pool.ideas.${reason}`, {
      record: `${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}`,
      n: wholeNumber(locale, wins + losses),
      date: date(locale, lastAt),
    })
  const { sorted, by } = useSorting({ name: ({ champion }: Suggestion) => champion.name, why })
  return (
    <Box className="ideas" title={t('pool.ideas')} hint={t('pool.ideas.hint')}>
      {suggestions.length === 0 ? (
        <p className="note">{t('pool.ideas.none')}</p>
      ) : (
        <Scroll rows={suggestions.length} label={t('pool.ideas')}>
          <table className="games">
            <thead>
              <tr>
                <SortHeading {...by} column="name" text={t('stat.by.champion')} rising />
                <SortHeading {...by} column="why" text={t('pool.ideas.why')} rising className="wide" />
                <td />
              </tr>
            </thead>
            <tbody>
              {sorted(suggestions).map((suggestion) => {
                const { champion, reason } = suggestion
                return (
                  <tr key={champion.id}>
                    <th scope="row">
                      <Champion champion={champion} attempt={attempt} onOpen={isPlayed(champion) ? onChampion : undefined} />
                    </th>
                    <td className="wide">{why(suggestion)}</td>
                    <td className="number">
                      <button
                        className="small"
                        type="button"
                        onClick={() =>
                          void (reason === 'again'
                            ? window.api.setPoolStatus(champion.id, 'playing')
                            : window.api.savePlan(champion.id, GOAL.standard, ''))
                        }
                      >
                        {t(reason === 'again' ? 'pool.ideas.playAgain' : 'pool.ideas.learn')}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Scroll>
      )}
    </Box>
  )
}
