import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { opponentOf, type GameDetail } from '../../core/game'
import type { Account, ProfileChoice, Status, SyncState } from '../../core/types'
import { Bars } from '../game/Bars'
import { OverTime } from '../game/OverTime'
import { Pick } from '../game/Pick'
import { GAME_VIEWS, gameView } from '../game/shown'
import { TeamsTable } from '../game/TeamsTable'
import { isMissing, Values } from '../game/Values'
import { PageName } from '../PageName'
import { pictureAttempt } from '../PageBar'
import type { Page } from '../Shell'
import { stays } from '../stays'
import { day } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { ScoreLine } from '../values'

/** A game in the list it was opened from. */
export interface OpenGame {
  id: string
  /** All of the list that can be opened, the newest first. spec: GAME-001.S3 */
  ids: string[]
}

interface Props {
  open: OpenGame
  onOpen(open: OpenGame): void
  /** The page it was opened from, what is open there, and the way back. */
  from: Page
  name?: string
  onBack(): void
  /** Of a player of a team. Without it, the own accounts. */
  of?: ProfileChoice
  accounts: Account[]
  status: Status
  sync: SyncState
  locale: string
}

/** SCR-game, in the place of the page it was opened from. spec: GAME-001 to GAME-006 */
export function GamePage({ open, onOpen, from, name, onBack, of, accounts, status, sync, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const heading = useRef<HTMLHeadingElement>(null)
  const { id, ids } = open
  const answer = useAnswer(async () => ({ id, game: await window.api.getGame(id, of) }), [id, accounts])
  const there = answer !== undefined
  useEffect(() => {
    if (!there) return
    const { activeElement } = document
    // What was clicked can still have the focus, although its page is hidden.
    if (activeElement === document.body || !activeElement?.checkVisibility()) heading.current?.focus({ preventScroll: true })
  }, [there])
  if (!answer) return null
  const { game } = answer
  const me = game?.players.find(({ number }) => number === game.me)
  const enemy = game && me ? opponentOf(game, me) : null
  const at = ids.indexOf(id)
  const step = (to: string | undefined, text: string) => (
    // It keeps the keyboard at the end of the list.
    <button type="button" aria-disabled={to === undefined} onClick={() => to !== undefined && onOpen({ id: to, ids })}>
      {text}
    </button>
  )
  const title = !me ? t('game.title') : enemy ? t('game.title.against', { name: me.champion.name, enemy: enemy.champion.name }) : me.champion.name
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page={from} name={name} inside={title} onBack={onBack} heading={heading} />
          {game && me && <Line {...{ game, locale, now }} score={me.numbers} won={game.won === me.side} role={me.role} />}
        </div>
      </header>
      <div className="gd-tools">
        {game && me && <Views game={game} />}
        <div className="gd-steps">
          {step(ids[at + 1], t('game.older'))}
          {step(at > 0 ? ids[at - 1] : undefined, t('game.newer'))}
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

interface LineProps {
  game: GameDetail
  score: { kills: number | null; deaths: number | null; assists: number | null }
  won: boolean
  role: GameDetail['players'][number]['role']
  now: number
  locale: string
}

/** How it ended, and which game it was. spec: GAME-001.S1 */
function Line({ game: { queue, outcome, seconds, startedAt }, score: { kills, deaths, assists }, won, role, now, locale }: LineProps) {
  const { t } = useTranslation()
  const facts = [t(`queue.${queue}`), role && t(`role.${role}`), t('game.minutes', { n: Math.floor(seconds / 60) }), day(t, locale, startedAt, now)]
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
  return (
    <div className="gd-page">
      {kept.view === 'teams' ? (
        <TeamsTable {...{ game, me, attempt, locale }} />
      ) : kept.view === 'time' ? (
        <OverTime {...{ id, game, me, accounts, locale }} chosen={kept} onChoose={choose} />
      ) : (
        <div className="gd-body">
          <Values {...{ game, me }} value={chosen.value} onValue={(value) => choose({ value })} />
          <Bars {...{ game, me, chosen, attempt, locale }} onChoose={choose} />
        </div>
      )}
    </div>
  )
}
