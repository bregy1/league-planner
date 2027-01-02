import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Fixture } from '../../core/fixture'
import { clockOf, PAGE_PARTS, type PagePart } from '../../core/leagueMatch'
import type { PageMatch, ReadPages } from '../../core/leaguePage'
import { dayOf } from '../../core/team'
import { inTurn } from '../matches/keeper'
import { matchDay, matchTime } from '../matches/words'
import { useCanEnter } from '../matches/writer'
import { useAnswer } from '../useAnswer'
import { HowToCopy, PageField } from './PageField'
import { WhichIsOurs } from './WhichIsOurs'

interface Props {
  fixture: Fixture
  /** The name of our team. */
  own: string
  changes: unknown[]
}

type Note = { kind: 'wrong' } | { kind: 'said'; text: string; isError?: boolean }

/** What its league says about the match, and the field for its page. spec: IMP-002.S1, IMP-004, IMP-010 */
export function FromLeague({ fixture, own, changes }: Props) {
  const { t, i18n } = useTranslation()
  const { id, team, date, league, startsAt } = fixture
  const canEnter = useCanEnter()
  const news = useAnswer(() => window.api.getPageNews(id), [id, date, startsAt, fixture.lineup, ...changes])
  const [note, setNote] = useState<Note | null>(null)
  /** Nothing on the page says which team is ours. spec: IMP-002.S5 */
  const [asking, setAsking] = useState<PageMatch | null>(null)
  const [busy, setBusy] = useState(false)
  const isComing = date >= dayOf(Date.now())
  const takesPage = league === 'prime' && team.id !== null && isComing
  if (!news && !takesPage) return null

  async function follow(match: PageMatch, ours: 0 | 1 | null) {
    setAsking(null)
    setNote(null)
    setBusy(true)
    const result = await inTurn(() => window.api.followMatchPage(id, match, ours)).catch(() => null)
    setBusy(false)
    if (!result) return setNote({ kind: 'said', text: t('matches.problem.failed'), isError: true })
    if (result.ok) {
      const left = result.left.length > 0 ? ` ${t('league.left', { names: result.left.join(', ') })}` : ''
      return setNote({ kind: 'said', text: t('league.read') + left })
    }
    if (result.reason === 'ours') return setAsking(match)
    setNote({ kind: 'said', text: t(`league.problem.${result.reason}`), isError: true })
  }
  function read(pages: ReadPages | null) {
    setAsking(null)
    if (pages?.match) return void follow(pages.match, null)
    setNote(pages?.team ? { kind: 'said', text: t('league.isTeam.match', { name: pages.team.name }), isError: true } : { kind: 'wrong' })
  }

  const nameOf = { us: own, them: team.name }
  /** "from Sat 16 Jan to Mon 18 Jan", and the time of day where that is what changed. spec: IMP-010.S1 */
  function moved(from: number): string {
    const [was, is] = [dayOf(from), date]
    const at = startsAt ?? null
    const [day, time] = [(each: string) => matchDay(i18n.language, each), (each: number | null) => (each === null ? '' : clockOf(each))]
    if (was === is) return t('league.moved', { from: time(from), to: time(at) })
    const isOther = at !== null && time(from) !== time(at)
    return t('league.moved', { from: isOther ? `${day(was)}, ${time(from)}` : day(was), to: isOther ? `${day(is)}, ${time(at)}` : day(is) })
  }
  const line = news && [
    t(`match.league.${news.league}`) + (news.bestOf === null ? '' : `: ${t('league.bestOf', { n: news.bestOf })}`),
    news.movedFrom !== null && moved(news.movedFrom),
    news.missing.length === 2 ? t('league.missing.both') : news.missing.length === 1 && t('league.missing', { name: nameOf[news.missing[0]!] }),
  ]
  const offers = news ? PAGE_PARTS.flatMap((part) => (news.offers[part] === undefined ? [] : [{ part, text: offered(part) }])) : []
  function offered(part: PagePart): string {
    const { when, us, them } = news!.offers
    if (part === 'when') return t('league.offer.when', { when: matchTime(i18n.language, dayOf(when!), when!) })
    return t('league.offer.five', { name: nameOf[part], names: (part === 'us' ? us! : them!).join(', ') })
  }
  return (
    <div className="fromLeague">
      {line && <p>{line.filter(Boolean).join(' · ')}</p>}
      {offers.map(({ part, text }) => (
        <p key={part} className="offer">
          <span>{text}</span>{' '}
          <button type="button" disabled={!canEnter} aria-label={t('league.take.label', { text })} onClick={() => void inTurn(() => window.api.answerPage(id, part, true))}>
            {t('league.take')}
          </button>{' '}
          <button type="button" disabled={!canEnter} aria-label={t('league.keep.label', { text })} onClick={() => void inTurn(() => window.api.answerPage(id, part, false))}>
            {t('league.keep')}
          </button>
        </p>
      ))}
      {takesPage && (
        <div className="paste">
          <PageField label={t('league.field.again')} placeholder={t('league.field.again')} disabled={!canEnter || busy} onRead={read} />
          {asking && <WhichIsOurs match={asking} onChoose={(ours) => void follow(asking, ours)} />}
          <p className={note?.kind === 'said' && !note.isError ? 'dim' : 'error'} role="status">
            {note && (note.kind === 'wrong' ? <HowToCopy page="match" /> : note.text)}
          </p>
        </div>
      )}
    </div>
  )
}
