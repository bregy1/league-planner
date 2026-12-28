import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BanPage } from '../../core/types'
import { Box } from '../Box'
import { Champion } from '../Champion'
import { oneDecimal, type CounterProps } from '../counters'
import { Nobody } from '../Nobody'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt } from '../PageBar'
import { publicHints, PublicSources } from '../PublicNumbers'
import { RoleChoice } from '../RoleChoice'
import { decimal, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useAnswer } from '../useAnswer'
import { Difference, show } from '../values'

/** At the top of the page. */
const WORST = 3
/** Rows before all are asked for. */
const FIRST = 12
/** What a cost is counted in. */
const GAMES = 1_000

/** SCR-bans. spec: CNTR-011, CNTR-012 */
export function Bans({ view, onView, onPool, ...page }: Omit<CounterProps, 'entries'>) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale } = page
  const data = useAnswer(() => window.api.getBans(view.role), [view.role, accounts, sync])
  if (!data) return null
  const title = t('bans.title')
  if (data.kind === 'empty') {
    return (
      <>
        <PageBar {...page} title={title} filterBy={[]} />
        <NoNumbers {...page} reason={data.reason} />
      </>
    )
  }
  const { role, champions, rows, public: state } = data
  const attempt = pictureAttempt(status, sync)
  const costly = rows.filter(({ cost }) => oneDecimal(cost) > 0).slice(0, WORST)
  const [worst] = costly
  return (
    <>
      <PageBar
        {...page}
        title={title}
        hints={[t('bans.about'), ...(champions.length > 0 ? publicHints(t, state, locale) : [])]}
        filterBy={[]}
        ownFilter={<RoleChoice role={view.role ?? role} onChange={(next) => onView({ ...view, role: next, answer: null })} />}
        picture={worst?.champion}
      >
        {worst && (
          <section className="lead" aria-label={t('stat.numbers')}>
            <div className="pick">
              <h2>{t('bans.worst')}</h2>
              <p className="now">{worst.champion.name}</p>
              <p>{t('bans.cost.value', { n: decimal(locale, worst.cost, 1), games: wholeNumber(locale, GAMES) })}</p>
            </div>
            <div className="numbers three">
              {costly.map(({ champion, cost, met }) => (
                <div key={champion.id}>
                  <Champion champion={champion} attempt={attempt} />
                  <strong>{decimal(locale, cost, 1)}</strong>
                  <small>{t('bans.met.value', { n: show(t, locale, 'winRate', met) })}</small>
                </div>
              ))}
            </div>
          </section>
        )}
      </PageBar>
      {champions.length === 0 ? (
        <Nobody role={role} onPool={onPool} />
      ) : (
        <BanList {...data} patch={status.patch} attempt={attempt} locale={locale} />
      )}
    </>
  )
}

interface ListProps extends BanPage {
  patch: string | null
  attempt: string
  locale: string
}

/** spec: CNTR-011.S4, CNTR-011.S6 */
function BanList({ champions, rows, public: state, patch, attempt, locale }: ListProps) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const most = rows[0]?.cost ?? 0
  const heading = (text: string, meaning: string) => (
    <th scope="col" className="number">
      <Tip className="sort" text={meaning}>
        {text}
      </Tip>
    </th>
  )
  return (
    <Box className="foes" title={t('bans.list')} hint={t('bans.list.hint')}>
      {oneDecimal(most) <= 0 && <p className="note">{t(rows.length > 0 ? 'bans.nothing' : 'bans.none')}</p>}
      {rows.length > 0 && (
        <table className="games bans">
          <thead>
            <tr>
              <th scope="col">{t('stat.by.champion')}</th>
              {heading(t('bans.cost'), t('bans.cost.meaning', { games: wholeNumber(locale, GAMES) }))}
              <td className="drawn" />
              {heading(t('bans.met'), t('bans.met.meaning'))}
              {heading(t('bans.points'), t('bans.points.meaning'))}
              {heading(t('bans.record'), t('bans.record.meaning'))}
              {champions.map(({ id, name }) => (
                <th key={id} scope="col" className="number own">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, all ? rows.length : FIRST).map(({ champion, cost, met, points, wins, losses, values }) => (
              <tr key={champion.id}>
                <th scope="row">
                  <Champion champion={champion} attempt={attempt} />
                </th>
                <td className="number estimate">{decimal(locale, cost, 1)}</td>
                <td className="drawn">
                  <span className="cost" aria-hidden="true">
                    <i style={{ width: most > 0 ? `${(100 * cost) / most}%` : 0 }} />
                  </span>
                </td>
                <td className="number">{show(t, locale, 'winRate', met)}</td>
                <td className="number">
                  <Difference value={oneDecimal(points)} digits={1} locale={locale} />
                </td>
                <td className="number">
                  {wins + losses > 0 ? `${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}` : t('source.none')}
                </td>
                {values.map((value, index) => (
                  <td key={champions[index]!.id} className="number">
                    <Heat value={value} locale={locale} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="below">
        {rows.length > FIRST && (
          <button className="quiet" type="button" onClick={() => setAll(!all)}>
            {all ? t('matchups.fewer') : t('matchups.all', { n: wholeNumber(locale, rows.length) })}
          </button>
        )}
        <PublicSources state={state} patch={patch} />
      </div>
    </Box>
  )
}

/** The stronger the ground, the more it matters. The sign says in which direction. */
function Heat({ value, locale }: { value: number | null; locale: string }) {
  const { t } = useTranslation()
  if (value === null) return t('source.none')
  const points = oneDecimal(value)
  const strength = `${Math.min(42, Math.round((100 * Math.abs(points)) / 9))}%`
  return (
    <span className="heat" style={{ background: `color-mix(in srgb, var(${points < 0 ? '--bad' : '--good'}) ${strength}, transparent)` }}>
      {decimal(locale, points, 1, true)}
    </span>
  )
}
