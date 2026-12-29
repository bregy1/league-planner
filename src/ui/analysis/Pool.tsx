import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysisPage, Playable, PlayerPool } from '../../core/analysis'
import { CARE, type EarlyReason } from '../../core/reasons'
import { Portrait } from '../Champion'
import { points, record } from '../matches/words'
import { RoleSymbol } from '../RoleSymbol'
import { Points } from '../values'
import { lookOf, Name, useTeamWords, type OpenWho } from './words'

interface Props {
  page: AnalysisPage
  /** Whose champions. */
  team: 0 | 1
  onTeam(team: 0 | 1): void
  onlySafe: boolean
  onOnlySafe(only: boolean): void
  onOpen: OpenWho
  attempt: string
  locale: string
}

/** What each player can play, the one we would pick first on top. spec: SCOUT-029, SCOUT-030 */
export function Pool({ page, team: chosen, onTeam, onlySafe, onOnlySafe, onOpen, attempt, locale }: Props) {
  const { t } = useTranslation()
  const words = useTeamWords(page.teams)
  const isAlone = page.teams.length === 1
  const team = isAlone ? 0 : chosen
  const { pool, pairs } = page.teams[team]!
  const foe = page.teams[1 - team]
  const order = !foe ? t('can.order.alone') : foe.own ? t('can.order.us') : t('can.order', { name: foe.name })
  return (
    <>
      <div className="an-tools">
        {!isAlone && (
          <div className="choice" role="group" aria-label={t('can.side')}>
            {([0, 1] as const).map((i) => (
              <button key={i} type="button" aria-pressed={team === i} onClick={() => onTeam(i)}>
                {page.teams[i]!.own ? t('can.side.us') : t('can.side.team', { name: words[i]!.name })}
              </button>
            ))}
          </div>
        )}
        <div className="choice" role="group" aria-label={t('can.filter')}>
          {[false, true].map((only) => (
            <button key={`${only}`} type="button" aria-pressed={onlySafe === only} onClick={() => onOnlySafe(only)}>
              {t(only ? 'can.filter.safe' : 'can.filter.all')}
            </button>
          ))}
        </div>
        <span className="dim">{order}</span>
      </div>
      <div className={`an-pool ${lookOf(page.teams, team)}`}>
        {pool.map((each) => (
          <Champions key={`${team} ${each.role} ${each.player?.id}`} {...{ each, team, onlySafe, onOpen, attempt, locale }} foe={foe?.pool.find(({ role }) => role === each.role)?.player?.name ?? null} />
        ))}
      </div>
      <section className="an-box" aria-label={t('pairs.title')}>
        <header>
          <h2>{t('pairs.title')}</h2>
          <small>{t('pairs.about')}</small>
        </header>
        {pairs.length === 0 ? (
          <p className="an-none">{t('pairs.none')}</p>
        ) : (
          <ul className="an-pairs">
            {pairs.map(({ champions, players, games, wins }) => (
              <li key={[...champions, ...players].map(({ id }) => id).join()}>
                {champions.map((champion) => (
                  <Portrait key={champion.id} champion={champion} attempt={attempt} />
                ))}
                <span>
                  <b>{champions.map(({ name }) => name).join(' + ')}</b>
                  <small>
                    {players.map(({ name }) => name).join(' + ')} · {record(t, locale, { games, wins })}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

interface ChampionsProps extends Pick<Props, 'team' | 'onlySafe' | 'onOpen' | 'attempt' | 'locale'> {
  each: PlayerPool
  /** The opponent of the role. */
  foe: string | null
}
function Champions({ each: { role, player, champions }, team, foe, onlySafe, onOpen, attempt, locale }: ChampionsProps) {
  const { t } = useTranslation()
  const shown = onlySafe ? champions.filter(({ pick }) => pick === 'first') : champions
  // With few games there is no value, and no word on whether it is safe (SCOUT-029.S2).
  const known = champions.filter(({ value }) => value !== null)
  const noneIsSafe = known.length > 0 && known.every(({ pick }) => pick === 'late')
  return (
    <section data-role={role}>
      <header>
        <RoleSymbol role={role} />
        <span>
          <small>{t(`role.${role}`)}</small>
          {player ? <Name who={{ ...player, role }} team={team} at={`pool${team}`} onOpen={onOpen} /> : <b>{t('comparison.nobody')}</b>}
        </span>
      </header>
      {shown.length === 0 ? (
        <p className="an-none">{t(champions.length === 0 ? 'can.none' : noneIsSafe ? 'can.none.safe' : 'can.none.unknown')}</p>
      ) : (
        <ul aria-label={t('can.list', { name: player?.name ?? '' })}>
          {shown.map((champion) => (
            <One key={champion.champion.id} {...{ champion, foe, attempt, locale }} player={player?.name ?? ''} />
          ))}
        </ul>
      )}
    </section>
  )
}

interface OneProps extends Pick<Props, 'attempt' | 'locale'> {
  champion: Playable
  player: string
  foe: string | null
}
/** One champion, and why. spec: SCOUT-029.S2 to SCOUT-029.S4 */
function One({ champion: { champion, games, wins, value, pick, reasons }, player, foe, attempt, locale }: OneProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const id = useId()
  const text = (reason: EarlyReason): string => {
    const values = { name: player, record: record(t, locale, { games, wins }), foe }
    if (!('enemies' in reason)) return t(`advice.reason.${reason.kind}`, values)
    const names = reason.enemies.map(({ name }) => name).join(t('advice.reason.and'))
    return t(reason.kind === 'loses' && !foe ? 'can.reason.loses.alone' : `advice.reason.${reason.kind}`, { ...values, names })
  }
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        <Portrait champion={champion} attempt={attempt} />
        <span>
          <b>{champion.name}</b>
          {value === null ? <small>{t('can.few')}</small> : pick && <span className={`an-pick ${pick}`}>{t(`can.${pick}`)}</span>}
        </span>
        {value !== null && (
          <span className="value" title={t('can.value', { n: points(locale, value) })}>
            <Points value={value} locale={locale} />
          </span>
        )}
      </button>
      {open && (
        <ul id={id} className="why">
          {reasons.map((reason) => (
            <li key={reason.kind} className={CARE.includes(reason.kind) ? 'care' : undefined}>
              {text(reason)}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
