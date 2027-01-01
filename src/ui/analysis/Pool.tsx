import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AnalysisPage, Playable, PlayerPool } from '../../core/analysis'
import { CARE, type EarlyReason } from '../../core/reasons'
import { BlindTable } from '../BlindTable'
import { Portrait } from '../Champion'
import { HeldMark } from '../HeldMark'
import { counteredShare, points, record } from '../matches/words'
import { RoleSymbol } from '../RoleSymbol'
import { PlayerSmurfLabel } from '../Smurf'
import { stays } from '../stays'
import { POOL_FILTERS, type PoolFilter } from '../teams'
import { count } from '../time'
import { Points } from '../values'
import { Listed, lookOf, Name, useTeamWords, type OpenWho } from './words'

/** So many champions are named that one is good against. */
const ANSWERS = 3

interface Props {
  page: AnalysisPage
  /** Whose champions. */
  team: 0 | 1
  onTeam(team: 0 | 1): void
  filter: PoolFilter
  onFilter(filter: PoolFilter): void
  onOpen: OpenWho
  attempt: string
  locale: string
}

/** What each player can play, the one we would pick first on top. spec: SCOUT-029, SCOUT-030 */
export function Pool({ page, team: chosen, onTeam, filter, onFilter, onOpen, attempt, locale }: Props) {
  const { t } = useTranslation()
  const words = useTeamWords(page.teams)
  const isAlone = page.teams.length === 1
  const team = isAlone ? 0 : chosen
  const { pool, pairs, onlyBadPairs, blind } = page.teams[team]!
  const foe = page.teams[1 - team]
  const order = !foe ? t('can.order.alone') : foe.own ? t('can.order.us') : t('can.order', { name: foe.name })
  return (
    <>
      <div ref={stays} className="an-tools stays">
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
          {POOL_FILTERS.map((each) => (
            <button key={each} type="button" aria-pressed={filter === each} onClick={() => onFilter(each)}>
              {t(`can.filter.${each}`)}
            </button>
          ))}
        </div>
        <span className="dim">{order}</span>
      </div>
      <p className="dim">{t(foe ? 'can.legend' : 'can.legend.alone')}</p>
      <div className={`an-pool ${lookOf(page.teams, team)}`}>
        {pool.map((each) => (
          <Champions key={`${team} ${each.role} ${each.player?.id}`} {...{ each, team, filter, onOpen, attempt, locale }} foe={foe?.pool.find(({ role }) => role === each.role)?.player?.name ?? null} />
        ))}
      </div>
      <BlindTable title={t('blind.title')} rows={blind} against={foe && words[1 - team]!.name} {...{ attempt, locale }} />
      <section className="an-box" aria-label={t('pairs.title')}>
        <header>
          <h2>{t('pairs.title')}</h2>
          <small>{t('pairs.about')}</small>
        </header>
        {pairs.length === 0 ? (
          <p className="an-none">{t(onlyBadPairs ? 'pairs.onlyBad' : 'pairs.none')}</p>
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

interface ChampionsProps extends Pick<Props, 'team' | 'filter' | 'onOpen' | 'attempt' | 'locale'> {
  each: PlayerPool
  /** The opponent of the role. */
  foe: string | null
}
/** 0 to 1: against the opponent, or else in general. spec: SCOUT-029.S3 */
const chanceOf = ({ blind }: Playable) => blind.foe ?? blind.general

function Champions({ each: { role, player, smurf, champions }, team, foe, filter, onOpen, attempt, locale }: ChampionsProps) {
  const { t } = useTranslation()
  const isShown = {
    all: () => true,
    blind: ({ word }: Pick<Playable, 'word'>) => word === 'blind',
    // spec: SCOUT-029.S8
    answer: ({ word, answers }: Pick<Playable, 'word' | 'answers'>) => (foe ? answers.length > 0 : word === 'wait'),
  }[filter]
  const shown = champions.filter(isShown)
  const isKnown = champions.some((each) => each.value !== null && chanceOf(each) !== null)
  // spec: POOL-012.S7
  const onlyBad = champions.some(({ unheld }) => unheld && isShown(unheld))
  const none = champions.length === 0 ? t('can.none') : onlyBad ? t('can.none.onlyBad') : filter === 'answer' ? t(foe ? 'can.none.answer' : 'can.none.wait', { name: foe }) : t(isKnown ? 'can.none.blind' : 'can.none.unknown')
  return (
    <section data-role={role}>
      <header>
        <RoleSymbol role={role} />
        <span>
          <small>{t(`role.${role}`)}</small>
          {player ? <Name who={{ ...player, role }} team={team} at={`pool${team}`} onOpen={onOpen} /> : <b>{t('comparison.nobody')}</b>}
          <PlayerSmurfLabel smurf={smurf} />
        </span>
      </header>
      {shown.length === 0 ? (
        <p className="an-none">{none}</p>
      ) : (
        <ul aria-label={t('can.list', { name: player?.name ?? '' })}>
          {shown.map((champion) => (
            <One key={champion.champion.id} {...{ champion, foe, filter, attempt, locale }} player={player?.name ?? ''} />
          ))}
        </ul>
      )}
    </section>
  )
}

interface OneProps extends Pick<Props, 'filter' | 'attempt' | 'locale'> {
  champion: Playable
  player: string
  foe: string | null
}
/** One champion, and why. spec: SCOUT-029.S2 to SCOUT-029.S4, SCOUT-029.S8, SCOUT-029.S9 */
function One({ champion: each, player, foe, filter, attempt, locale }: OneProps) {
  const { champion, games, wins, value, word, blind, answers, reasons, held } = each
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const id = useId()
  const text = (reason: EarlyReason): string => {
    const values = { name: player, record: record(t, locale, { games, wins }), foe }
    if (!('enemies' in reason)) return t(`advice.reason.${reason.kind}`, values)
    const names = reason.enemies.map(({ name }) => name).join(t('advice.reason.and'))
    return t(reason.kind === 'loses' && !foe ? 'can.reason.loses.alone' : `advice.reason.${reason.kind}`, { ...values, names })
  }
  const chance = value === null ? null : chanceOf(each)
  const shares = { name: foe, general: blind.general !== null && counteredShare(t, locale, blind.general), foe: blind.foe !== null && counteredShare(t, locale, blind.foe) }
  const isAnswer = filter === 'answer' && answers.length > 0
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
        <Portrait champion={champion} attempt={attempt} />
        <span>
          <b>{champion.name}</b>
          {/* spec: SCOUT-029.S10 */}
          <span className="played">
            <small>{t(value === null ? 'can.few' : 'stat.games', count(locale, games))}</small>
            {!isAnswer && word && <span className={`an-pick ${word}`}>{t(`can.${word}`)}</span>}
            {/* spec: POOL-012.S6 */}
            <HeldMark held={held} />
          </span>
          {isAnswer && (
            <small>
              {t('can.answers')} <Listed items={answers.slice(0, ANSWERS).map(({ name }) => name)} />
            </small>
          )}
        </span>
        {value !== null && (
          <span className="value">
            <span title={t('can.value', { n: points(locale, value) })}>
              <Points value={value} locale={locale} />
            </span>
            {chance !== null && (
              <small title={t('can.chance', { share: counteredShare(t, locale, chance) })}>
                <span className="said">{t('can.chance.said')} </span>
                {counteredShare(t, locale, chance)}
              </small>
            )}
          </span>
        )}
      </button>
      {open && (
        <div id={id} className="why">
          {reasons.length > 0 ? (
            <ul>
              {reasons.map((reason) => (
                <li key={reason.kind} className={CARE.includes(reason.kind) ? 'care' : undefined}>
                  {text(reason)}
                </li>
              ))}
            </ul>
          ) : (
            // Nothing is said for what the player does not want. spec: POOL-012.S6
            <p>{record(t, locale, { games, wins })}</p>
          )}
          {value !== null && chance !== null && <p>{t(blind.foe === null ? 'can.blind.general' : blind.general === null ? 'can.blind.foe' : 'can.blind.both', shares)} {t('can.blind.games', count(locale, blind.games))}</p>}
        </div>
      )}
    </li>
  )
}
