import { useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { hasLanes, opponentOf, type GameDetail } from '../../core/game'
import { AskAiButton } from '../chat/AskAiButton'
import type { Account, Status, SyncState } from '../../core/types'
import { Bars } from '../game/Bars'
import { GameChats } from '../game/GameChats'
import { Lineup } from '../game/Lineup'
import { OverTime } from '../game/OverTime'
import { Pick } from '../game/Pick'
import { GAME_VIEWS, gameView } from '../game/shown'
import { Summary } from '../game/Summary'
import { TeamsTable } from '../game/TeamsTable'
import { useMinutes } from '../game/useMinutes'
import { isMissing, Values } from '../game/Values'
import { PageName } from '../PageName'
import { pictureAttempt } from '../PageBar'
import { stays } from '../stays'
import type { ListedGame, OpenGame } from '../teams'
import { day } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { ScoreLine } from '../values'

interface Props {
  open: OpenGame
  onOpen(open: OpenGame): void
  accounts: Account[]
  status: Status
  sync: SyncState
  locale: string
}

/** SCR-game, in a tab. spec: GAME-001 to GAME-013 */
export function GamePage({ open, onOpen, accounts, status, sync, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const heading = useRef<HTMLHeadingElement>(null)
  const { id, list, of } = open
  const answer = useAnswer(async () => ({ id, who: of?.name, game: await window.api.getGame(id, of ? { player: of.player, off: of.off } : undefined) }), [id, accounts])
  useLayoutEffect(() => {
    document.querySelector('.page')?.scrollTo({ top: 0 })
  }, [])
  const there = answer !== undefined
  useEffect(() => {
    if (!there) return
    const { activeElement } = document
    // What was clicked can still have the focus, although its page is hidden.
    if (activeElement === document.body || !activeElement?.checkVisibility()) heading.current?.focus({ preventScroll: true })
  }, [there])
  if (!answer) return null
  const { game, who } = answer
  const me = game?.players.find(({ number }) => number === game.me)
  const enemy = game && me ? opponentOf(game, me) : null
  const at = list.findIndex((each) => each.id === id)
  const step = (to: ListedGame | undefined, text: string) => (
    // It keeps the keyboard at the end of the list.
    <button type="button" aria-disabled={to === undefined} onClick={() => to !== undefined && onOpen({ ...open, id: to.id, of: to.of === undefined ? of : to.of })}>
      {text}
    </button>
  )
  const title = !me ? t('game.title') : enemy ? t('game.title.against', { name: me.champion.name, enemy: enemy.champion.name }) : me.champion.name
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="overview" name={title} heading={heading} />
          {game && me && <Line {...{ game, who, locale, now }} score={me.numbers} won={game.won === me.side} role={me.role} />}
        </div>
      </header>
      <div className="gd-tools">
        {game && me && <Views game={game} />}
        <div className="gd-steps">
          {me && <AskAiButton about={{ kind: 'game', id, of: of && { player: of.player, off: of.off } }} subject={{ kind: 'game', name: of?.name ?? null, champion: me.champion.name, enemy: enemy?.champion.name ?? null, score: scoreText(me) }} />}
          {step(list[at + 1], t('game.older'))}
          {step(list[at - 1], t('game.newer'))}
        </div>
      </div>
      {game && me ? (
        <Shown key={answer.id} {...{ id: answer.id, game, me, accounts, locale }} attempt={pictureAttempt(status, sync)} />
      ) : (
        <section className="panel">
          <p>{t('game.unreadable')}</p>
        </section>
      )}
    </>
  )
}

const scoreText = ({ numbers: { kills, deaths, assists } }: GameDetail['players'][number]) => [kills, deaths, assists].join('/')

interface LineProps {
  game: GameDetail
  /** The player of a team whose game it is. */
  who?: string
  score: { kills: number | null; deaths: number | null; assists: number | null }
  won: boolean
  role: GameDetail['players'][number]['role']
  now: number
  locale: string
}

/** How it ended, and which game it was. spec: GAME-001.S1 */
function Line({ game: { queue, outcome, seconds, startedAt }, score: { kills, deaths, assists }, who, won, role, now, locale }: LineProps) {
  const { t } = useTranslation()
  const facts = [who, t(`queue.${queue}`), role && t(`role.${role}`), t('game.minutes', { n: Math.floor(seconds / 60) }), day(t, locale, startedAt, now)]
  return (
    <p className="gd-line">
      {outcome === 'finished' ? <strong className={won ? 'gd-won' : 'gd-lost'}>{t(won ? 'stat.win' : 'stat.loss')}</strong> : <strong>{t(`game.${outcome}`)}</strong>}
      <ScoreLine score={{ kills: kills ?? 0, deaths: deaths ?? 0, assists: assists ?? 0 }} locale={locale} />
      <span className="hint">{facts.filter(Boolean).join(' · ')}</span>
    </p>
  )
}

/** One at a time. It stays for the next game. spec: GAME-003.S5 */
function Views({ game }: { game: GameDetail }) {
  const { t } = useTranslation()
  const kept = gameView.use()
  return (
    <>
      <Pick label={t('game.view')} options={GAME_VIEWS} now={kept.view} textOf={(view) => t(`game.view.${view}`)} onPick={(view) => gameView.choose({ ...kept, view })} />
      {kept.view !== 'time' && isMissing(game, 'taken') && <span className="hint">{t('game.less')}</span>}
    </>
  )
}

interface ShownProps {
  id: string
  game: GameDetail
  me: GameDetail['players'][number]
  accounts: Account[]
  attempt: string
  locale: string
}

function Shown({ id, game, me, accounts, attempt, locale }: ShownProps) {
  const kept = gameView.use()
  // spec: GAME-003.S6 — the value chosen in another game may not be in this copy.
  const chosen = isMissing(game, kept.value) ? { ...kept, value: 'gold' as const } : kept
  const choose = (change: Partial<typeof kept>) => gameView.choose({ ...kept, ...change })
  const minutes = useMinutes(id, accounts, kept.view !== 'bars', kept.view === 'time' && hasLanes(game))
  return (
    <div className="gd-page">
      <div className="gd-side">
        <Lineup {...{ game, me, attempt, locale }} />
        <GameChats {...{ id, accounts, locale }} />
      </div>
      <div className="gd-view">
        {kept.view === 'teams' ? (
          <>
            <Summary {...{ game, me, minutes, attempt, locale }} />
            <TeamsTable {...{ game, me, attempt, locale }} />
          </>
        ) : kept.view === 'time' ? (
          <OverTime {...{ game, me, minutes, attempt, locale }} chosen={kept} onChoose={choose} />
        ) : (
          <div className="gd-body">
            <Values {...{ game, me }} value={chosen.value} onValue={(value) => choose({ value })} />
            <Bars {...{ game, me, chosen, attempt, locale }} onChoose={choose} />
          </div>
        )}
      </div>
    </div>
  )
}
