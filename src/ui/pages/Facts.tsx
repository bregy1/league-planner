import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Fact } from '../../core/draft'
import type { FactsPage } from '../../core/team'
import { Artwork, Portrait } from '../Champion'
import { Bar } from '../comparison/Bar'
import { listed } from '../comparison/chosen'
import { NoOwn, NoTeam } from '../comparison/Missing'
import { useNextMatch } from '../comparison/useNextMatch'
import { pictureAttempt } from '../PageBar'
import type { TeamProps } from '../teams'
import { count, wholeNumber } from '../time'
import { show } from '../values'

const ABOUT = ['all', 'them', 'us', 'both'] as const

/** SCR-facts. spec: DRAFT-008 */
export function Facts(props: TeamProps) {
  const { t } = useTranslation()
  const page = useNextMatch(props, (team, { lineup }) => window.api.getFacts(team, lineup))
  if (!page) return null
  if (page.kind === 'facts') return <Listed {...props} page={page} />
  return <NoTeam title={t('facts.title')} own={page.own} onTeams={() => props.onPage('teams')} />
}

function Listed({ status, sync, locale, view, onView, onPage, page }: TeamProps & { page: FactsPage }) {
  const { t } = useTranslation()
  const [said, setSaid] = useState('')
  const attempt = pictureAttempt(status, sync)
  const { team, facts, loading, known } = page
  const of = (about: (typeof ABOUT)[number]) => facts.filter((fact) => about === 'all' || fact.about === about)
  const [first, ...others] = of(view.about)

  const heading = useRef<HTMLHeadingElement>(null)
  /** The fact whose button has the focus. With new numbers it can move to another place, or go. spec: NFR-ACC-001.S1 */
  const held = useRef<string | null>(null)
  useEffect(() => {
    if (held.current === null || document.activeElement !== document.body) return
    const target = document.querySelector<HTMLElement>(`[data-fact="${CSS.escape(held.current)}"]`) ?? heading.current
    target?.focus({ preventScroll: true })
  })

  /** Why there is nothing, or nothing about them. spec: DRAFT-008.S4 */
  const none = known.them ? (known.us ? 'none' : 'noneOfUs') : loading ? 'wait' : 'empty'

  /** spec: DRAFT-008.S3 */
  function open({ champions, to: { ask, foe, pair, foes } }: Fact) {
    const kept = view.chosen?.team === team.id ? view.chosen : { team: team.id, foes: {}, them: null, us: null }
    const them = foe ? { side: 'them' as const, ...foe } : kept.them
    onView({ ...view, team: team.id, ask, pair: pair ?? view.pair, fact: champions.map(({ id }) => id), chosen: { ...kept, them, foes: foes ?? kept.foes } })
    onPage('comparison')
  }
  const parts = { attempt, locale, onOpen: open }
  return (
    <div
      className="comparison"
      onFocus={({ target }) => (held.current = target.closest<HTMLElement>('[data-fact]')?.dataset.fact ?? null)}
      onBlur={() => (held.current = null)}
    >
      <Bar
        heading={heading}
        title={t('facts.title')}
        match={page}
        locale={locale}
        onTeam={(id) => onView({ ...view, team: id, chosen: null, fact: null })}
        onRenew={() => {
          void window.api.renewTeam(team.id)
          setSaid(t('comparison.said.renew', { name: team.name }))
        }}
      >
        {facts.length > 0 && <span className="hint">{t('facts.count', count(locale, facts.length))}</span>}
      </Bar>
      <p className="said" role="status">
        {said}
      </p>
      {!page.own && <NoOwn onTeams={() => onPage('teams')} />}
      {facts.length === 0 ? (
        <section className="panel">
          <h2>{t(none === 'noneOfUs' ? 'facts.none.title' : `facts.${none}.title`)}</h2>
          <p>{t(`facts.${none}`)}</p>
          {known.them && loading && <p>{t('facts.follow')}</p>}
          {none === 'empty' ? (
            <button className="primary" type="button" onClick={() => onPage('teams')}>
              {t('comparison.toTeams')}
            </button>
          ) : (
            <button
              className="primary"
              type="button"
              onClick={() => {
                onView({ ...view, fact: null })
                onPage('comparison')
              }}
            >
              {t('facts.toDraft')}
            </button>
          )}
        </section>
      ) : (
        <>
          <div className="pick" role="group" aria-label={t('facts.about')}>
            {ABOUT.map((about) => (
              <button key={about} type="button" aria-pressed={view.about === about} onClick={() => onView({ ...view, about })}>
                {t(`facts.about.${about}`)} <span className="dim">{wholeNumber(locale, of(about).length)}</span>
              </button>
            ))}
          </div>
          {first ? <Large key={keyOf(first)} fact={first} {...parts} /> : <p className="panel">{t('facts.none.about')}</p>}
          {others.length > 0 && (
            <ul className="facts" aria-label={t('facts.more')}>
              {others.map((fact) => (
                <Row key={keyOf(fact)} fact={fact} {...parts} />
              ))}
            </ul>
          )}
          {loading ? <p className="dim">{t('facts.follow')}</p> : !known.them && <p className="dim">{t('facts.empty')}</p>}
        </>
      )}
    </div>
  )
}

/** Two facts of one kind are about different players or champions. */
const keyOf = ({ kind, players, champions }: Fact) => [kind, ...players, ...champions.map(({ id }) => id)].join(' ')

interface FactProps {
  fact: Fact
  onOpen(fact: Fact): void
  attempt: string
  locale: string
}

/** spec: DRAFT-008.S1 */
function Large({ fact, onOpen, attempt, locale }: FactProps) {
  const { t } = useTranslation()
  const { parts, why, button } = useWords(fact, locale)
  return (
    <section className={`catch ${fact.about}`} aria-label={t('facts.first')}>
      {fact.face && <Artwork champion={fact.face} attempt={attempt} />}
      <div>
        <span className="whose">{t(`facts.side.${fact.about}`)}</span>
        {/* A number is larger than words. */}
        <strong aria-hidden="true" className={parts[1]!.length > 12 ? 'words' : undefined}>
          {parts[1]}
        </strong>
        <h2>{parts.join('')}</h2>
        <p>{why}</p>
        <button className="primary" type="button" data-fact={keyOf(fact)} onClick={() => onOpen(fact)}>
          {button}
        </button>
      </div>
    </section>
  )
}

function Row({ fact, onOpen, attempt, locale }: FactProps) {
  const { t } = useTranslation()
  const { parts, why, button } = useWords(fact, locale)
  const [before, bold, after] = parts
  return (
    <li className={`fact ${fact.about}`}>
      {fact.face ? <Portrait champion={fact.face} attempt={attempt} /> : <span />}
      <div>
        <p>
          {before}
          <b>{bold}</b>
          {after}
        </p>
        <small>
          <span className="whose">{t(`facts.side.${fact.about}`)}</span>
          {' · '}
          {why}
        </small>
      </div>
      <button type="button" data-fact={keyOf(fact)} onClick={() => onOpen(fact)}>
        {button}
      </button>
    </li>
  )
}

/** A fact in words: the sentence in three parts with the number in the middle, what it means, and where the button leads. */
function useWords({ kind, players, champions, roles, shares, numbers, means, ours, to }: Fact, locale: string) {
  const { t, i18n } = useTranslation()
  const names = (list: Fact['champions'], type?: Intl.ListFormatType) => listed(i18n.language, list.map(({ name }) => name), type)
  const number = (value: number | undefined) => (value === undefined ? undefined : wholeNumber(locale, value))
  const share = (value: number | undefined) => (value === undefined ? undefined : show(t, locale, 'winRate', 100 * value, 0))
  // More than fit in the sentence.
  const others = kind === 'shared' ? numbers[0]! - champions.length : 0
  const all = others > 0 ? t('facts.andMore', { names: champions.map(({ name }) => name).join(', '), ...count(locale, others) }) : names(champions)
  const values = {
    ...{ name: players[0], other: players[1], champion: champions[0]?.name, second: champions[1]?.name, champions: all },
    ...{ share: share(shares[0]), rest: share(shares[1]), n: number(numbers[0]), m: number(numbers[1]), k: number(numbers[2]), count: numbers[0] },
    ...{ role: roles[0] && t(`role.${roles[0]}`), elsewhere: roles[1] && t(`role.${roles[1]}`), ours: names(ours, 'disjunction') },
  }
  const alone = kind === 'bench' && players.length === 1
  return {
    parts: t(alone ? 'facts.bench.alone' : `facts.${kind}`, values).split(/<\/?b>/),
    why: t(means ? `facts.${kind}.why.${means}` : `facts.${kind}.why`, values),
    button: t(`facts.to.${to.ask}`, { champion: to.foe && champions.find(({ id }) => id === to.foe!.champion)?.name }),
  }
}
