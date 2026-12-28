import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { outcomeOf, scoreOf, type Fixture, type FixtureGame, type Side } from '../../core/fixture'
import type { Champion } from '../../core/types'
import { count, wholeNumber } from '../time'
import { AskOnce } from './AskOnce'
import { Face } from './Face'
import { matchDay, matchName } from './words'

interface Props {
  fixture: Fixture
  /** Today, as YYYY-MM-DD. */
  today: string
  /** One line, until it is clicked. spec: MATCH-006.S5 */
  older: boolean
  championOf(id: number): Champion
  onOpen(): void
  onDelete(): void
  attempt: string
  locale: string
}

/** One match with its games. spec: MATCH-006 */
export function MatchCard({ fixture, today, older, championOf, onOpen, onDelete, attempt, locale }: Props) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const [unfolded, setUnfolded] = useState(false)
  const { team, date, league, withDraft, games } = fixture
  const outcome = outcomeOf(fixture)
  const { won, lost } = scoreOf(fixture)
  const state = outcome ?? (date > today && won + lost === 0 ? 'toCome' : 'running')
  const name = matchName(t, i18n.language, fixture)
  const open = !older || unfolded
  const opens = t(outcome ? 'matches.open' : 'matches.continue')
  const head = (
    <>
      <span>{matchDay(i18n.language, date)}</span> <b>{t('matches.against', { name: team.name })}</b>{' '}
      {open && <span className="dim">{withDraft ? t(`match.league.${league}`) : t('matches.withoutDraft', { league: t(`match.league.${league}`) })}</span>}
    </>
  )
  return (
    <article className="match" data-outcome={outcome ?? undefined} aria-labelledby={id}>
      <header>
        <h3 id={id}>
          {older ? (
            <button type="button" className="fold" aria-expanded={unfolded} onClick={() => setUnfolded(!unfolded)}>
              <span aria-hidden="true">{unfolded ? '▾' : '▸'}</span> {head}
            </button>
          ) : (
            head
          )}
        </h3>
        <span className="end">
          <span className="state">{t(`match.state.${state}`)}</span>
          <b className="mono">{t('match.score', { won: wholeNumber(locale, won), lost: wholeNumber(locale, lost) })}</b>
          {open && (
            <button type="button" aria-label={t('matches.open.label', { text: opens, name: team.name })} onClick={onOpen}>
              {opens}
            </button>
          )}
          <AskOnce
            text={t('match.delete')}
            label={t('match.delete.label', { name })}
            question={t('match.delete.ask', { ...count(locale, games.length), name })}
            onYes={onDelete}
          />
        </span>
      </header>
      {open && games.map((game) => <Game key={game.number} {...{ game, withDraft, championOf, attempt, locale }} />)}
    </article>
  )
}

interface GameProps extends Pick<Props, 'championOf' | 'attempt' | 'locale'> {
  game: FixtureGame
  withDraft: boolean
}

/** The whole row is green or red, and says it in a word. spec: MATCH-006.S4 */
function Game({ game: { number, result, log }, withDraft, championOf, attempt, locale }: GameProps) {
  const { t } = useTranslation()
  const picks = (side: Side) => log.flatMap((entry) => (entry.kind === 'pick' && entry.side === side && entry.champion !== null ? [championOf(entry.champion)] : []))
  const five = (side: Side) => (
    <ul className="five" aria-label={t(`match.picks.${side}`)}>
      {picks(side).map((champion) => (
        <li key={champion.id}>
          <Face champion={champion} attempt={attempt} />
        </li>
      ))}
    </ul>
  )
  const [ours, theirs] = [picks('us').length > 0, picks('them').length > 0]
  return (
    <div className="game" data-result={result ?? undefined}>
      <span>{t('match.game', { n: wholeNumber(locale, number) })}</span>
      <span className="word">{t(`match.state.${result ?? 'open'}`)}</span>
      {!ours && !theirs ? (
        <span className="dim">{t(withDraft ? 'matches.noPicks' : 'matches.onlyResult')}</span>
      ) : (
        <span className="against">
          {ours && five('us')}
          {theirs && <span className="dim">{t('matches.versus')}</span>}
          {theirs && five('them')}
        </span>
      )}
    </div>
  )
}
