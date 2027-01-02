import type { TFunction } from 'i18next'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { LiveGame as Game, LiveGamePage, LiveState } from '../../core/live'
import type { Role } from '../../core/match'
import { Artwork } from '../Champion'
import { MyLane } from '../liveGame/Lane'
import { Lists, Teams } from '../liveGame/Teams'
import { NoNumbers } from '../NoNumbers'
import { pictureAttempt, type PageProps } from '../PageBar'
import { PageName } from '../PageName'
import { stays } from '../stays'
import { ago, sinceWhen, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import type { Entries } from '../useEntries'
import { useNow } from '../useNow'

interface Props extends PageProps {
  entries: Entries
  onCounter(role: Role, enemy: number): void
  /** A player of one of the teams. */
  onPlayer(id: string, name: string): void
  /** To enter a key. */
  onKey(): void
}

/** SCR-live. spec: LIVE-001 to LIVE-009 */
export function LiveGame(props: Props) {
  const { accounts, status, sync, locale, entries, onCounter, onPlayer, onKey } = props
  const { t } = useTranslation()
  // Only while the page is in front. spec: LIVE-001.S3
  useEffect(() => {
    void window.api.watchLive(true)
    return () => void window.api.watchLive(false)
  }, [])
  /** Goes up when something was changed here, which shows at once. */
  const [turn, setTurn] = useState(0)
  const page = useAnswer(() => entries.ask(window.api.getLiveGame), [accounts, turn])
  if (!page) return null
  const { game, lane, state } = page
  const attempt = pictureAttempt(status, sync)
  const me = game?.players.find(({ isMe }) => isMe)
  const enemy = lane[0]
  const swap = (first: number, second: number) => void window.api.swapLanes(game!.id, first, second).then(() => setTurn((now) => now + 1))
  const again = () => void window.api.lookForGame()
  return (
    <>
      <header ref={stays} className={enemy ? 'bar over' : 'bar'}>
        <div className="top">
          <PageName page="live" />
          <p className="hint">{game ? <About game={game} locale={locale} /> : t('liveGame.what')}</p>
          {game && (
            <div className="filters lv-buttons">
              {game.isOver ? (
                // spec: LIVE-001.S5
                <>
                  <button className="primary" type="button" disabled={sync.running} onClick={() => void window.api.update()}>
                    {t('sync.start')}
                  </button>
                  <button type="button" onClick={again}>
                    {t('liveGame.next')}
                  </button>
                </>
              ) : (
                <ToPorofessor account={null} />
              )}
              {game.kind !== 'arena' && game.askable > 0 && (
                <button type="button" title={t('liveGame.all.meaning', { count: game.askable })} onClick={() => void window.api.openLivePage('opgg', null)}>
                  {t('liveGame.all')}
                </button>
              )}
            </div>
          )}
        </div>
      </header>
      {game && enemy && me && (
        <div className="hero lv-hero">
          <Artwork key={enemy.champion.id} champion={enemy.champion} attempt={attempt} />
          <MyLane {...{ game, me, entries, attempt, locale, onCounter }} enemies={entries.over(lane.map(({ row }) => row), page.asked).map((row, i) => ({ ...lane[i]!, row }))} onSwap={swap} />
        </div>
      )}
      {game ? (
        game.kind === 'rift' ? (
          <Teams key={game.id} {...{ game, onPlayer, attempt, locale }} onSwap={swap} />
        ) : game.kind === 'lists' ? (
          <Lists {...{ game, onPlayer, attempt, locale }} />
        ) : (
          // spec: LIVE-009.S4
          <section className="panel">
            <h2>{t('liveGame.arena.title')}</h2>
            <p>{t('liveGame.arena')}</p>
          </section>
        )
      ) : state === 'noAccount' || state === 'noneTicked' ? (
        // spec: LIVE-009.S5
        <NoNumbers {...props} reason={state} />
      ) : (
        <Nothing {...{ page, locale, onKey }} onAgain={again} />
      )}
      <p className="said" role="status">
        {said(t, page)}
      </p>
    </>
  )
}

/** Only what changes the page, and not every look. */
function said(t: TFunction, { game, state }: LiveGamePage): string {
  if (!game) return state === 'stopped' ? t('liveGame.stopped.title') : ''
  if (game.isOver) return t('liveGame.over')
  return game.done === game.askable ? t('liveGame.said') : ''
}

/** "Solo · Halfmoon · since 21:04". */
function About({ game: { queue, account, startedAt, isOver, done, askable, kind }, locale }: { game: Game; locale: string }) {
  const { t } = useTranslation()
  const where = [t(`liveGame.queue.${queue}`, { defaultValue: t(`queue.${queue}`) }), account.name]
  if (isOver) return [t('liveGame.over'), ...where].join(' · ')
  if (kind !== 'arena' && done < askable) return [t('liveGame.done', { n: done, all: askable }), ...where].join(' · ')
  return [...where, startedAt === null ? t('liveGame.loads') : t('liveGame.since', { time: sinceWhen(locale, startedAt, Date.now()) })].join(' · ')
}

/** spec: LIVE-006, LIVE-006.S2 */
function ToPorofessor({ account }: { account: { id: string; name: string } | null }) {
  const { t } = useTranslation()
  return (
    <button
      type="button"
      aria-label={account ? t('liveGame.porofessor.of', { name: account.name }) : undefined}
      onClick={() => void window.api.openLivePage('porofessor', account && { account: account.id })}
    >
      {t('liveGame.porofessor')}
    </button>
  )
}

type Reason = 'looking' | 'pausing' | 'stopped' | 'noKey' | 'rejected' | 'offline' | 'refused' | 'server'
/** What is wrong comes before how the search goes on. */
const reasonOf = (state: LiveState, problem: LiveGamePage['problem']): Reason => (state === 'noKey' || state === 'rejected' ? state : (problem ?? (state as Reason)))

/** No game on the page: why, and what helps. spec: LIVE-001.S2, LIVE-009 */
function Nothing({ page: { state, problem, looks, nextAt, until, accounts }, locale, onAgain, onKey }: { page: LiveGamePage; locale: string; onAgain(): void; onKey(): void }) {
  const { t } = useTranslation()
  const now = useNow()
  const reason = reasonOf(state, problem)
  const needsKey = reason === 'noKey' || reason === 'rejected'
  let row: ReactNode
  if (needsKey)
    row = (
      <button className="primary" type="button" onClick={onKey}>
        {t('liveGame.toKey')}
      </button>
    )
  else if (state !== 'looking')
    row = (
      <>
        <button className={state === 'stopped' ? 'primary' : undefined} type="button" onClick={onAgain}>
          {t('liveGame.again')}
        </button>
        <span className="dim">
          {state === 'stopped' || nextAt === null ? t('liveGame.stopped') : <Countdown {...{ nextAt, until: until!, looks, locale }} />}
        </span>
      </>
    )
  return (
    <section className="lv-empty" aria-label={t(`liveGame.${reason}.title`)}>
      <div>
        <h2>{t(`liveGame.${reason}.title`)}</h2>
        <p>{t(`liveGame.${reason}.text`)}</p>
        {row && <p className="lv-row">{row}</p>}
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">{t('liveGame.accounts')}</th>
            <th scope="col">{t('liveGame.accounts.last')}</th>
            <th scope="col">{t('liveGame.accounts.state')}</th>
            <th scope="col">
              <span className="said">{t('liveGame.porofessor')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <tr key={account.id}>
              <th scope="row">{account.name}</th>
              <td className="dim">{account.lastGameAt === null ? t('source.none') : ago(t, account.lastGameAt, now)}</td>
              <td className={needsKey ? 'dim' : undefined}>{t(`liveGame.account.${needsKey ? 'open' : account.state}`)}</td>
              <td>
                <ToPorofessor account={account} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** Of its own, so that only this is drawn every second. */
function Countdown({ nextAt, until, looks, locale }: { nextAt: number; until: number; looks: number; locale: string }) {
  const { t } = useTranslation()
  const now = useNow(1_000)
  const left = wholeNumber(locale, Math.max(0, Math.ceil((nextAt - now) / 1_000)))
  return t('liveGame.countdown', { count: looks, left, until: sinceWhen(locale, until, now) })
}
