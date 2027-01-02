import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysedTeam } from '../../core/analysis'
import { championNamed, withRoles, type AskPage, type AskPick, type AskSide, type PlayedBy, type StoredAnalysis, type WinCondition } from '../../core/ask'
import type { Role } from '../../core/match'
import { opensPlayer } from '../comparison/openPlayers'
import type { OpenWho } from '../analysis/words'
import { Portrait } from '../Champion'
import { RoleDrawing } from '../RoleSymbol'
import { count, date, wholeNumber } from '../time'
import { show } from '../values'
import { AiSign } from './AiSign'
import { Rate } from './Rate'

interface Props {
  analysis: StoredAnalysis
  page: AskPage
  teams: AnalysedTeam[]
  appBans: ReadonlySet<number>
  onOpen: OpenWho
  onNew(): void
  attempt: string
  locale: string
}

/** Who plays a role on one side now. */
export const playing = (teams: AnalysedTeam[], side: AskSide, role: Role) =>
  teams.find(({ own }) => own === (side === 'us'))?.pool.find((each) => each.role === role)?.player

/**
 * One analysis: what the AI wrote, and beside it what the stored games say. Everything of the AI is shown as text
 * only. spec: ASK-003.S3, ASK-003.S5, ASK-004, ASK-006.S4, ASK-008.S3
 */
export function Analysis({ analysis, page, teams, appBans, onOpen, onNew, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { answer, games } = analysis
  const head = useRef<HTMLDivElement>(null)
  useEffect(() => head.current?.focus({ preventScroll: true }), [])

  /** The name of somebody with the symbol of their lane, as a way to their profile. spec: ASK-004.S4, ASK-004.S8 */
  function link(side: AskSide, found: { id: string; name: string }, role: Role, key: string): ReactNode {
    const place = teams.findIndex(({ own }) => own === (side === 'us'))
    const id = `ask-${analysis.id}-${key}`
    const label = t('ask.player', { name: found.name, role: t(`role.${role}`) })
    return (
      <button
        key={key}
        id={id}
        type="button"
        className={`name ask-who ${side}`}
        title={label}
        aria-label={label}
        {...opensPlayer((tab) => onOpen({ id: found.id, name: found.name, role }, place as 0 | 1, null, id, tab))}
      >
        <RoleDrawing role={role} />
        {found.name}
      </button>
    )
  }

  /** A player of one side by their role. */
  function player(side: AskSide, role: Role, key: string, otherwise: string): ReactNode {
    const found = playing(teams, side, role)
    return found ? link(side, found, role, key) : otherwise
  }

  /** A text of the AI: its roles become players, nothing else becomes anything. */
  const said = (text: string, key: string) =>
    withRoles(text).map((piece, i) => (typeof piece === 'string' ? piece : <span key={i}>{player(piece.side, piece.role, `${key}-${i}`, piece.text)}</span>))

  const champion = (name: string) => {
    const found = championNamed(page.champions, name)
    return found ? (
      <span className="champion">
        <Portrait champion={found} attempt={attempt} />
        <span>{found.name}</span>
      </span>
    ) : (
      <span className="champion">
        <span className="portrait" aria-hidden="true">
          ?
        </span>
        <span>
          {name}
          <small>{t('ask.noChampion')}</small>
        </span>
      </span>
    )
  }

  /** Games on a champion, and whose they are. spec: ASK-004.S8 */
  function numbers(side: AskSide, who: PlayedBy, champion: number, key: string) {
    const { games, wins } = who.record[champion]!
    return (
      <span className="ask-stored">
        <span className="ask-data">{t('ask.stored', { ...count(locale, games), rate: show(t, locale, 'winRate', (100 * wins) / games, 0) })}</span>
        {who.role ? link(side, who, who.role, key) : <span>{who.name}</span>}
      </span>
    )
  }
  const nothing = (key: 'ask.never.played' | 'ask.noData') => <span className="ask-data none">{t(key)}</span>
  /** Whoever of one side has the most games on the champion, substitutes as well. */
  const most = (side: AskSide, champion: number) =>
    page.players[side].filter((each) => each.record[champion]).sort((a, b) => b.record[champion]!.games - a.record[champion]!.games)[0]

  /**
   * What the player named has on it; for a ban anybody of theirs counts. "Never played" only with games to say it from.
   * spec: ASK-004.S2, ASK-004.S7
   */
  function stored({ champion: name, side, role }: AskPick, isBan: boolean, key: string) {
    const found = championNamed(page.champions, name)
    if (!found) return nothing('ask.noData')
    const named = page.players[side].find((each) => each.playing && each.role === role)
    if (named?.record[found.id]) return numbers(side, named, found.id, key)
    const other = isBan ? most(side, found.id) : undefined
    if (other) return numbers(side, other, found.id, key)
    return nothing(named && named.games > 0 ? 'ask.never.played' : 'ask.noData')
  }

  /** A champion of a plan can be on either side; ours is looked at first. */
  function anybody(name: string, key: string) {
    const found = championNamed(page.champions, name)
    if (!found) return nothing('ask.noData')
    for (const side of ['us', 'them'] as const) {
      const who = most(side, found.id)
      if (who) return numbers(side, who, found.id, key)
    }
    const isKnown = [...page.players.us, ...page.players.them].some(({ games }) => games > 0)
    return nothing(isKnown ? 'ask.never.played' : 'ask.noData')
  }

  const app = <span className="ask-tag app">{t('ask.tag.app')}</span>

  const picks = (title: string, key: 'bans' | 'firstPicks' | 'practise', entries: AskPick[]) => (
    <section className="an-box" aria-label={title}>
      <header>
        <AiSign />
        <h2>{title}</h2>
      </header>
      <table className="ask-table">
        <thead>
          <tr>
            <th className="c">{t('ask.col.champion')}</th>
            <th className="p">{t(key === 'bans' ? 'ask.col.against' : 'ask.col.for')}</th>
            <th>{t('ask.col.why')}</th>
            <th className="a">
              {app} {t('ask.col.stored')}
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, i) => {
            const found = championNamed(page.champions, entry.champion)
            return (
              <tr key={i}>
                <td className="c">{champion(entry.champion)}</td>
                <td className="p">{player(entry.side, entry.role, `${key}-${i}`, t(`role.${entry.role}`))}</td>
                <td>
                  <div className="ask-ai">{said(entry.why, `${key}-why-${i}`)}</div>
                </td>
                <td className="a">
                  {stored(entry, key === 'bans', `${key}-stored-${i}`)}
                  {key === 'bans' && found && appBans.has(found.id) && <span className="ask-same">{t('ask.same')}</span>}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )

  const wins = (entries: WinCondition[]) => (
    <section className="an-box" aria-label={t('ask.question.winConditions')}>
      <header>
        <AiSign />
        <h2>{t('ask.question.winConditions')}</h2>
        <small>{t('ask.wins.legend')}</small>
      </header>
      {entries.map((entry, i) => (
        <div className="ask-win" key={i}>
          <div className="ask-ai">
            <h3>{said(entry.title, `win-title-${i}`)}</h3>
            {said(entry.how, `win-how-${i}`)}
          </div>
          <ul>
            {entry.champions.map((name, j) => (
              <li key={j}>
                {champion(name)}
                {anybody(name, `win-${i}-${j}`)}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )

  return (
    <>
      <div className="ask-head" ref={head} tabIndex={-1}>
        <div className="ask-row">
          <AiSign whole />
          {analysis.model && <span className="ask-model">{analysis.model}</span>}
          <span>{t('ask.from', { day: date(locale, analysis.createdAt), us: wholeNumber(locale, games.us), them: wholeNumber(locale, games.them) })}</span>
          <button type="button" className="end" onClick={onNew}>
            {t('ask.new')}
          </button>
        </div>
        {analysis.fresh > 0 && (
          <div className="ask-row ask-fresh">
            <span>{t('ask.fresh', count(locale, analysis.fresh))}</span>
            <button type="button" className="end" onClick={onNew}>
              {t('ask.fresh.new')}
            </button>
          </div>
        )}
        <div className="ask-ai ask-summary">{said(answer.summary, 'summary')}</div>
        <small>{t('ask.legend')}</small>
      </div>
      {answer.bans && picks(t('ask.question.bans'), 'bans', answer.bans)}
      {answer.firstPicks && picks(t('ask.question.firstPicks'), 'firstPicks', answer.firstPicks)}
      {answer.winConditions && wins(answer.winConditions)}
      {answer.practise && picks(t('ask.practise.title'), 'practise', answer.practise)}
      {answer.own && (
        <section className="an-box" aria-label={t('ask.ourQuestion')}>
          <header>
            <AiSign />
            <h2>{t('ask.ourQuestion')}</h2>
            <small>{analysis.question}</small>
          </header>
          <div className="ask-in">
            <div className="ask-ai">{said(answer.own, 'own')}</div>
          </div>
        </section>
      )}
      <Rate id={analysis.id} feedback={analysis.feedback} />
    </>
  )
}
