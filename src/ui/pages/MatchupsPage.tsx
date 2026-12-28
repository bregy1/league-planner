import { useTranslation } from 'react-i18next'
import { kindOf, swing, type Kind } from '../../core/counters'
import type { MatchupRow } from '../../core/types'
import { Choice } from '../Choice'
import type { CounterProps } from '../counters'
import { MatchupDetail } from '../MatchupDetail'
import { MatchupTable } from '../MatchupTable'
import { Nobody } from '../Nobody'
import { NoNumbers } from '../NoNumbers'
import { PageBar, pictureAttempt } from '../PageBar'
import { publicHints, PublicSources } from '../PublicNumbers'
import { wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'
import { show } from '../values'

const KINDS: Kind[] = ['hard', 'even', 'easy']

/** SCR-matchups. spec: CNTR-007 to CNTR-010, CNTR-012 */
export function MatchupsPage({ view, onView, entries, onPool, ...page }: CounterProps) {
  const { t } = useTranslation()
  const { accounts, sync, status, locale } = page
  const data = useAnswer(() => entries.ask(() => window.api.getMatchups(view.own)), [view.own, accounts, sync])
  if (!data) return null
  const title = t('versus.title')
  const attempt = pictureAttempt(status, sync)
  if (data.kind === 'empty' || !data.champion) {
    return (
      <>
        <PageBar {...page} title={title} filterBy={[]} />
        {data.kind === 'empty' ? <NoNumbers {...page} reason={data.reason} /> : <Nobody role={null} onPool={onPool} />}
      </>
    )
  }
  const { champion, estimate, pool, public: state } = data
  const rows = entries.over(data.rows, data.asked)
  const chosen = rows.find(({ opponent }) => opponent.id === view.opponent) ?? rows[0]
  const choose = (row: MatchupRow) => onView({ ...view, own: row.champion.id, opponent: row.opponent.id })
  const groups = KINDS.map((kind) => ({ kind, rows: rows.filter((row) => kindOf(row) === kind) }))
  // The choice is ahead of the answer, but it may have left the pool.
  const own = pool.find((each) => each.champion.id === view.own)?.champion ?? champion
  return (
    <>
      <PageBar
        {...page}
        title={title}
        hints={[t('versus.about'), ...publicHints(t, state, locale)]}
        filterBy={[]}
        ownFilter={
          <Choice
            label={t('versus.own')}
            value={String(own.id)}
            options={pool.map((each) => [
              String(each.champion.id),
              t('versus.own.one', { name: each.champion.name, role: t(`role.${each.role}`), n: wholeNumber(locale, each.games) }),
            ])}
            onChange={(id) => onView({ ...view, own: Number(id) })}
          />
        }
        picture={champion}
      >
        <section className="lead" aria-label={t('stat.numbers')}>
          <div className="pick">
            <p className="now">{champion.name}</p>
            <p>{t('versus.estimate', { n: show(t, locale, 'winRate', estimate) })}</p>
          </div>
          {rows.length > 0 && <Extremes rows={rows} locale={locale} />}
        </section>
      </PageBar>
      {!chosen ? (
        <section className="panel">
          <p>{t('versus.none', { name: champion.name })}</p>
          <PublicSources state={state} patch={status.patch} />
        </section>
      ) : (
        <div className="pair withDetail">
          <MatchupTable
            title={t('versus.list', { name: champion.name })}
            hint={t('versus.list.hint')}
            by="opponent"
            groups={groups
              .filter((group) => group.rows.length > 0)
              .map((group) => ({
                title: t('pool.group', { status: t(`counter.kind.${group.kind}`), n: wholeNumber(locale, group.rows.length) }),
                rows: group.rows,
              }))}
            drawn={swing}
            onChoose={choose}
            {...{ chosen, attempt, locale }}
          >
            <PublicSources state={state} patch={status.patch} />
          </MatchupTable>
          <MatchupDetail row={chosen} patch={status.patch} onHold={() => choose(chosen)} {...{ entries, locale }} />
        </div>
      )}
    </>
  )
}

/** spec: CNTR-007.S2 */
function Extremes({ rows, locale }: { rows: MatchupRow[]; locale: string }) {
  const { t } = useTranslation()
  const games = ({ wins, losses }: MatchupRow) => wins + losses
  const met = rows.reduce((most, row) => (games(row) > games(most) ? row : most))
  const boxes = [
    ['versus.hardest', rows[0]!],
    ['versus.easiest', rows.at(-1)!],
    ['versus.met', games(met) > 0 ? met : null],
  ] as const
  return (
    <div className="numbers three">
      {boxes.map(([key, row]) => (
        <div key={key}>
          <span className="term">{t(key)}</span>
          <strong className="name">{row ? row.opponent.name : t('source.none')}</strong>
          <small>
            {row ? t('versus.value', { n: show(t, locale, 'winRate', row.total) }) : t('versus.met.none')}
            {row && games(row) > 0 && (
              <>
                , <span className="whole">{`${wholeNumber(locale, row.wins)}–${wholeNumber(locale, row.losses)}`}</span>
              </>
            )}
          </small>
        </div>
      ))}
    </div>
  )
}
