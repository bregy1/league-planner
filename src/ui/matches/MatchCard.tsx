import { useId, useState, type MouseEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { outcomeOf, scoreOf, type Fixture, type FixtureGame, type Side } from '../../core/fixture'
import type { Champion } from '../../core/types'
import { count, wholeNumber } from '../time'
import { AskOnce } from './AskOnce'
import { Face } from './Face'
import { RemoveGame } from './RemoveGame'
import { matchName, matchTime } from './words'

interface Props {
  fixture: Fixture
  /** Today, as YYYY-MM-DD. */
  today: string
  /** One line, until it is clicked. spec: MATCH-006.S5 */
  older: boolean
  championOf(id: number): Champion
  /** Without a number it opens where it was left. */
  onOpen(game?: number): void
  onDelete(): void
  /** The app found it at its league, and nobody has opened it on this PC yet. spec: IMP-008.S1 */
  isFresh: boolean
  isLive: boolean
  onLive(): void
  /** Somebody else writes it right now: their name. spec: TEAM-008.S2 */
  writer: string | undefined
  /** Games can be removed at the moment. */
  canMove: boolean
  onRemove(game: number): void
  attempt: string
  locale: string
}

/** One match with its games. spec: MATCH-006 */
export function MatchCard({ fixture, today, older, championOf, onOpen, onDelete, isFresh, isLive, onLive, writer, canMove, onRemove, attempt, locale }: Props) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const [unfolded, setUnfolded] = useState(false)
  const { team, date, startsAt, league, withDraft, games } = fixture
  const outcome = outcomeOf(fixture)
  const { won, lost } = scoreOf(fixture)
  const state = outcome ?? (date > today && won + lost === 0 ? 'toCome' : 'running')
  const name = matchName(t, i18n.language, fixture)
  const open = !older || unfolded
  const opens = t(outcome ? 'matches.open' : 'matches.continue')
  /** Everything without a click of its own opens the match, or the game it stands for. The buttons do the same for the keyboard. spec: MATCH-006.S2 */
  function click({ target }: MouseEvent) {
    const at = target as Element
    if (at.closest('button, .sure')) return
    // An older one unfolds first. spec: MATCH-006.S5
    if (!open) return setUnfolded(true)
    const game = at.closest<HTMLElement>('.game')?.dataset.game
    onOpen(game ? Number(game) : undefined)
  }
  const head = (
    <>
      <span>{matchTime(i18n.language, date, startsAt)}</span> <b>{t('matches.against', { name: team.name })}</b>{' '}
      {open && <span className="dim">{withDraft ? t(`match.league.${league}`) : t('matches.withoutDraft', { league: t(`match.league.${league}`) })}</span>}
    </>
  )
  return (
    <article className="match" data-outcome={outcome ?? undefined} aria-labelledby={id} onClick={click}>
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
          {isFresh && <span className="freshTag">{t('league.fresh', { league: t(`match.league.${league}`) })}</span>}
          {writer && <span className="writesTag">{t('entries.writes.list', { name: writer })}</span>}
          <span className="state">{t(`match.state.${state}`)}</span>
          <b className="mono">{t('match.score', { won: wholeNumber(locale, won), lost: wholeNumber(locale, lost) })}</b>
          {/* spec: MATCH-013.S1 */}
          {isLive ? (
            <span className="liveTag">{t('live.mark')}</span>
          ) : (
            open && (
              <button type="button" aria-label={t('matches.open.label', { text: t('live.set'), name: team.name })} onClick={onLive}>
                {t('live.set')}
              </button>
            )
          )}
          {open && (
            <button type="button" aria-label={t('matches.open.label', { text: opens, name: team.name })} onClick={() => onOpen()}>
              {opens}
            </button>
          )}
          <AskOnce
            text={t('match.delete')}
            label={t('match.delete.label', { name })}
            question={t('match.delete.ask', { ...count(locale, games.length), name })}
            disabled={writer !== undefined}
            onYes={onDelete}
          />
        </span>
      </header>
      {open &&
        games.map((game) => (
          <Game key={game.number} {...{ game, withDraft, championOf, attempt, locale }} label={t('matches.open.game', { n: game.number, name: team.name })} onOpen={() => onOpen(game.number)}>
            {games.length > 1 && <RemoveGame game={game} match={name} disabled={!canMove} onRemove={() => onRemove(game.number)} />}
          </Game>
        ))}
    </article>
  )
}

interface GameProps extends Pick<Props, 'championOf' | 'attempt' | 'locale'> {
  game: FixtureGame
  withDraft: boolean
  label: string
  onOpen(): void
  /** At the end of the row. */
  children: ReactNode
}

/** The whole row is green or red, and says it in a word. spec: MATCH-006.S4 */
function Game({ game: { number, result, log }, withDraft, championOf, label, onOpen, children, attempt, locale }: GameProps) {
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
    <div className="game" data-game={number} data-result={result ?? undefined}>
      <button type="button" className="toGame" aria-label={label} onClick={onOpen}>
        {t('match.game', { n: wholeNumber(locale, number) })}
      </button>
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
      {children}
    </div>
  )
}
