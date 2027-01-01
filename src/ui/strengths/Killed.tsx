import { useEffect, useId, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { busiest, type DeathKind, type DeathPlace, type DeathRow, type KillsState } from '../../core/strengths'
import { timeLeft } from '../teams/progress'
import { count, decimal, wholeNumber } from '../time'
import { useNow } from '../useNow'

interface Props {
  kills: KillsState
  /** Of a jungler only "solo killed" is there. */
  jungle: boolean
  mark: ReactNode
  locale: string
  onLoad(): void
  onStop(): void
}

/** How often, when and where the player dies in lane. spec: STAT-044 */
export function Killed({ kills, jungle, mark, locale, onLoad, onStop }: Props) {
  const { t } = useTranslation()
  const title = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const { kinds, places, placesOf, games, of } = kills
  const n = (value: number) => wholeNumber(locale, value)
  return (
    <section className="panel flush splits killed" aria-labelledby={title}>
      <header>
        <h2 ref={heading} id={title} tabIndex={-1}>
          {t('strengths.killed', { context: jungle ? 'jungle' : undefined })}
        </h2>
        {mark}
        <span className="hint">{games > 0 ? t('strengths.killed.of', { n: n(games), ...count(locale, of, 'all') }) : t('strengths.killed.what')}</span>
      </header>
      <Loading {...{ kills, locale, onLoad, onStop }} onGone={() => heading.current?.focus({ preventScroll: true })} />
      {games > 0 && (
        <>
          <div className="kills">
            <div>
              {kinds.map((row) => (
                <Kind key={row.kind} row={row} locale={locale} />
              ))}
            </div>
            <Places places={places} games={placesOf} locale={locale} />
          </div>
          <p className="foot">{t('strengths.killed.how', { context: jungle ? 'jungle' : undefined })}</p>
        </>
      )}
    </section>
  )
}

/** What is missing, and how to get it. Nothing when everything is there. spec: STAT-044.S5 to STAT-044.S7, STAT-044.S9, STAT-044.S10 */
function Loading({ kills, locale, onLoad, onStop, onGone }: Pick<Props, 'kills' | 'locale' | 'onLoad' | 'onStop'> & { onGone(): void }) {
  const { t } = useTranslation()
  const now = useNow()
  const { games, offer, loading, hasKey, unread, gone: never } = kills
  const n = (value: number) => wholeNumber(locale, value)
  const busy = loading !== null && loading.state !== 'failed'
  const button = busy ? { text: t('profile.normals.stop'), act: onStop } : !hasKey ? null : loading ? { text: t('data.tryAgain'), act: onLoad } : offer && { text: t('strengths.killed.ask', count(locale, offer.games)), act: onLoad }
  /** The button that was pressed may be gone when everything is there. */
  const pressed = useRef(false)
  const gone = !button
  useEffect(() => {
    if (!gone || !pressed.current) return
    pressed.current = false
    if (document.activeElement === document.body) onGone()
  }, [gone])

  const all = games + (loading?.left ?? 0)
  const progress = t('sync.progress', { n: n(games), all: n(all) })
  const line = loading
    ? [progress, loading.state === 'failed' ? hasKey && t('profile.normals.failed') : loading.state === 'waiting' ? t('strengths.killed.waiting') : loading.doneAt !== null && timeLeft(t, loading.doneAt, now)].filter(Boolean).join(', ')
    : offer && hasKey && t('strengths.killed.offer', { minutes: Math.max(1, Math.round(offer.ms / 60_000)) })
  const needsKey = !hasKey && (loading !== null || offer !== null)
  if (!button && !line && !needsKey && unread + never === 0) return null
  return (
    <div className="offer">
      {button && (
        <button
          type="button"
          className={busy ? 'secondary' : 'primary'}
          onClick={() => {
            pressed.current = true
            button.act()
          }}
        >
          {button.text}
        </button>
      )}
      {busy && <progress value={games} max={Math.max(all, 1)} aria-label={t('strengths.killed')} />}
      {line && <span role={busy ? undefined : 'status'}>{line}</span>}
      {needsKey && <span role="status">{t('profile.normals.key')}</span>}
      {/* spec: STAT-044.S9 */}
      {unread > 0 && <span role="status">{t('strengths.killed.unread', count(locale, unread))}</span>}
      {never > 0 && <span>{t('strengths.killed.never', count(locale, never))}</span>}
    </div>
  )
}

function Kind({ row: { kind, deaths, mine, theirs, verdict, minutes, enemyHalf }, locale }: { row: DeathRow; locale: string }) {
  const { t } = useTranslation()
  const most = Math.max(...minutes, 1)
  const when = busiest(minutes)
  const percent = (value: number) => t('stat.value.winRate', { n: wholeNumber(locale, value) })
  return (
    <div className={`death ${kind}`}>
      <div>
        <p className="call">
          <Shape kind={kind} />
          {t(`strengths.killed.${kind}`, { mine: decimal(locale, mine, 2), theirs: decimal(locale, theirs, 2) })}
        </p>
        <small>
          <em className={{ more: 'bad', fewer: 'good', even: '', few: '' }[verdict]}>{t(`strengths.killed.verdict.${verdict}`)}</em>, {t('strengths.killed.deaths', count(locale, deaths))}
        </small>
      </div>
      <div>
        <div className="minutes" role="img" aria-label={t('strengths.killed.minutes', { minutes: minutes.map((each, i) => `${i + 1}: ${each}`).join(', ') })}>
          {minutes.map((each, i) => (
            <span key={i} title={t('strengths.killed.minute', { minute: i + 1, ...count(locale, each) })}>
              <i style={{ height: `${(100 * each) / most}%` }} />
              {/* Every second one has its number below it. */}
              {i % 2 === 1 && i + 1}
            </span>
          ))}
        </div>
        {when && <small>{t('strengths.killed.most', { from: when[0], to: when[1] })}</small>}
      </div>
      {enemyHalf !== null && (
        <div>
          <div className="halves" aria-hidden="true">
            <i style={{ flex: enemyHalf }} />
            <i style={{ flex: 100 - enemyHalf }} />
          </div>
          <small>{t('strengths.killed.half', { enemy: percent(enemyHalf), own: percent(100 - enemyHalf) })}</small>
        </div>
      )}
    </div>
  )
}

const Shape = ({ kind }: { kind: DeathKind }) => <i className={`shape ${kind}`} aria-hidden="true" />

/** The drawing is so wide and high, with the map inside it. */
const [SIZE, EDGE] = [166, 8]
const MAP = SIZE - 2 * EDGE

/** The own base is always at the bottom left. spec: STAT-044.S3 */
function Places({ places, games, locale }: { places: DeathPlace[]; games: number; locale: string }) {
  const { t } = useTranslation()
  const caption = t('strengths.killed.newest', count(locale, games))
  return (
    <figure>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={`${t('strengths.killed.map')}, ${caption}`}>
        <rect x={EDGE} y={EDGE} width={MAP} height={MAP} />
        <path className="river" d="M8 8l150 150" />
        <path className="lanes" d="M20 146V20h126M20 146h126V20M20 146L146 20" />
        <text x="13" y="153">
          {t('strengths.killed.own')}
        </text>
        <text x="153" y="22" textAnchor="end">
          {t('strengths.killed.enemy')}
        </text>
        {places.map(({ kind, x, y }, i) => {
          const [left, top] = [EDGE + MAP * x, EDGE + MAP * (1 - y)]
          return kind === 'solo' ? <path key={i} className="solo" d={`M${left} ${top - 3.4}l3.4 3.4-3.4 3.4-3.4-3.4z`} /> : <circle key={i} className="ganked" cx={left} cy={top} r="2.7" />
        })}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}
