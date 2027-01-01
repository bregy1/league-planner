import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formsOf, GAME_VALUES, hasLanes, opponentOf, USUAL, valueOf, type GameDetail, type GamePlayer, type GameValue } from '../../core/game'
import { ROLES } from '../../core/match'
import { Portrait } from '../Champion'
import { RoleDrawing } from '../RoleSymbol'
import { count } from '../time'
import { Pick } from './Pick'
import { colourOf, GAME_ORDERS, showFromUsual, showUsual, showValue, type GameView } from './shown'

interface Props {
  game: GameDetail
  me: GamePlayer
  chosen: GameView
  onChoose(change: Partial<GameView>): void
  attempt: string
  locale: string
}

/** The longest bar leaves room for its number. */
const LONGEST = 82

/** One line for each player, and a bar for those who are shown. Make it anew for another game: it remembers who that is. spec: GAME-003, GAME-004 */
export function Bars({ game, me, chosen, onChoose, attempt, locale }: Props) {
  const { t } = useTranslation()
  const enemy = opponentOf(game, me)
  /** Without lanes nobody is the opponent, and all ten are shown. spec: GAME-003.S7 */
  const others = enemy ? game.players.filter((player) => player !== me && player !== enemy).map(({ number }) => number) : []
  const [off, setOff] = useState(others)
  const { value } = chosen
  const forms = formsOf(value)
  const form = forms.includes(chosen.form) ? chosen.form : 'total'
  const lanes = hasLanes(game)
  const order = lanes ? chosen.order : 'size'
  const show = (n: number | null, signed = false) => showValue(t, locale, value, form, n, signed)
  const of = (player: GamePlayer) => valueOf(game, player, value, form)
  const isOff = ({ number }: GamePlayer) => off.includes(number)

  const shown = game.players.filter((player) => !isOff(player))
  const usual = game.usual?.[value][form]
  const mark = isOff(me) ? null : (usual?.value ?? null)
  const most = Math.max(...shown.map((player) => of(player) ?? 0), mark ?? 0) || 1
  const width = (n: number) => `${(LONGEST * Math.max(0, n)) / most}%`

  /** Of the whole teams, whoever is shown. spec: GAME-003.S2 */
  const sums = [me.side, ...new Set(game.players.map(({ side }) => side).filter((side) => side !== me.side))].map((side) => {
    const numbers = game.players.filter((player) => player.side === side).map((player) => valueOf(game, player, value, form === 'share' ? 'total' : form))
    return numbers.includes(null) ? null : numbers.reduce<number>((sum, each) => sum + each!, 0)
  })
  const [ours = null, theirs = null] = sums

  const row = (player: GamePlayer) => {
    const n = of(player)
    const left = isOff(player)
    const isMe = player === me
    // The number stands behind the mark when that is further out.
    const behind = isMe && mark !== null && n !== null && mark > n ? `${(LONGEST * (mark - Math.max(0, n))) / most}%` : undefined
    return (
      <button
        key={player.number}
        type="button"
        className={`gd-row ${player.side === me.side ? 'gd-us' : 'gd-them'}${isMe ? ' gd-me' : ''}`}
        aria-pressed={!left}
        title={t(left ? 'game.bring' : 'game.leave', { name: player.champion.name })}
        onClick={() => setOff(left ? off.filter((each) => each !== player.number) : [...off, player.number])}
      >
        <RoleDrawing role={player.role} />
        <Portrait champion={player.champion} attempt={attempt} />
        <span className="gd-who">
          <span>{player.champion.name}</span>
          {player.name && <small>{player.name}</small>}
        </span>
        <span className="said">{t(player.side === me.side ? 'game.own' : 'game.enemy')}</span>
        <span className="gd-track">
          {!left && n !== null && <i style={{ width: width(n) }} />}
          {!left && (
            <span className="mono" style={{ marginInlineStart: behind }}>
              {show(n)}
            </span>
          )}
          {isMe && mark !== null && <i className="gd-usual" style={{ insetInlineStart: width(mark) }} />}
        </span>
      </button>
    )
  }
  /** Of all ten, so that nobody jumps when a bar comes or goes. spec: GAME-003.S8 */
  const bySize = game.players.toSorted((a, b) => (of(b) ?? -1) - (of(a) ?? -1))

  const difference = (n: number, text: string) => <span className={`mono ${colourOf(value, n)}`}>{text}</span>
  return (
    <section className="panel flush gd-graph" aria-label={t(`game.value.${value}`)}>
      <header>
        <h2>{t(`game.value.${value}`)}</h2>
        <div className="gd-choices">
          {forms.length > 1 && <Pick label={t('game.form')} options={forms} now={form} textOf={(each) => t(`game.form.${each}`)} onPick={(each) => onChoose({ form: each })} />}
          {lanes && <Pick label={t('game.order')} options={GAME_ORDERS} now={order} textOf={(each) => t(`game.order.${each}`)} onPick={(each) => onChoose({ order: each })} />}
        </div>
      </header>
      {GAME_VALUES[value].adds && ours !== null && theirs !== null && (
        <div className="gd-sum">
          <span className="gd-us">
            {t('game.own')} <b className="mono">{showValue(t, locale, value, form === 'share' ? 'total' : form, ours)}</b>
          </span>
          <span className="gd-split" aria-hidden="true">
            <i style={{ flexGrow: ours }} />
            <i style={{ flexGrow: theirs }} />
          </span>
          <span className="gd-them">
            <b className="mono">{showValue(t, locale, value, form === 'share' ? 'total' : form, theirs)}</b> {t('game.enemy')}
          </span>
        </div>
      )}
      <div className="gd-bars">
        {order === 'size'
          ? bySize.map(row)
          : ROLES.map((role) => {
              const mine = game.players.find((player) => player.role === role && player.side === me.side)!
              const other = opponentOf(game, mine)!
              const [a, b] = [of(mine), of(other)]
              return (
                <div key={role} className="gd-lane" role="group" aria-label={t(`role.${role}`)}>
                  <div>
                    {row(mine)}
                    {row(other)}
                  </div>
                  {a !== null && b !== null && !isOff(mine) && !isOff(other) && difference(a - b, show(a - b, true))}
                </div>
              )
            })}
      </div>
      <p className="gd-about">
        {usual && of(me) !== null && (
          <span>
            {usual.value === null ? (
              t('game.usual.few', { name: me.champion.name, role: t(`role.${me.role!}`), from: USUAL.from, ...count(locale, usual.games) })
            ) : (
              <>
                <i className="gd-key" aria-hidden="true" />
                {t('game.usual', { name: me.champion.name, role: t(`role.${me.role!}`), ...count(locale, usual.games) })}{' '}
                <b className="mono">{showUsual(t, locale, value, form, usual.value)}</b>, {t('game.usual.now')}{' '}
                {difference(of(me)! - usual.value, showFromUsual(t, locale, value, form, of(me)! - usual.value))}
              </>
            )}
          </span>
        )}
        {enemy && of(me) !== null && of(enemy) !== null && (
          <span>
            {t('game.against', { name: enemy.champion.name })} {difference(of(me)! - of(enemy)!, show(of(me)! - of(enemy)!, true))}
          </span>
        )}
        {(off.length > 0 || others.length > 0) && (
          <button type="button" onClick={() => setOff(off.length > 0 ? [] : others)}>
            {t(off.length > 0 ? 'game.all' : 'game.lane')}
          </button>
        )}
        <span className="hint">{t('game.click')}</span>
      </p>
    </section>
  )
}
