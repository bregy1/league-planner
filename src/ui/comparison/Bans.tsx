import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import type { Answered, Ban as BanData, ComparisonPage, Lane } from '../../core/team'
import { Portrait } from '../Champion'
import { publicHints } from '../PublicNumbers'
import { count, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { Difference, show } from '../values'
import { allOf, idOf, laneOf, listed, placesOf, same, whole, type Chosen } from './chosen'

/** From here on a part of the ban value is a reason for it. */
const REASON = 1

interface Props {
  page: ComparisonPage
  chosen: Chosen | null
  onChoose(chosen: Chosen): void
  /** Marks the champion on the board as long as one points at its ban. */
  onPoint(places: Chosen[]): void
  attempt: string
  locale: string
}

/** What is worth a ban, and what is played much and not listed. spec: SCOUT-013, SCOUT-015 */
export function Bans({ page, chosen, onChoose, onPoint, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { lanes, bans, answered, unplaced } = page
  const waiting = lanes.filter(({ them }) => them?.stage === 'mastery').map(({ them }) => them!.name)
  const follow = waiting.length > 0 && t('comparison.follow', { names: waiting.join(', ') })
  const none = t('comparison.bans.none')
  const judged = lanes.some(({ them }) => them?.stage === 'games')
  const hints = lanes.some(({ us }) => us) ? publicHints(t, page.public, locale) : []
  const theirs = ({ role, champion }: Pick<Answered, 'role' | 'champion'>) => laneOf(page, role).theirs.find((each) => each.champion.id === champion.id)!
  return (
    <section className="strip" aria-label={t('comparison.bans')}>
      <div className="stripHead">
        <h2>
          <Tip className="term" text={t('comparison.bans.meaning')}>
            {t('comparison.bans')}
          </Tip>
        </h2>
        <p>{t('comparison.bans.about')}</p>
        {hints.map((hint) => (
          <p key={hint}>{hint}</p>
        ))}
      </div>
      {bans.length > 0 && (
        <ul className="cards">
          {bans.map((each) => {
            const places = placesOf(each)
            const [place] = places
            return (
              <li key={each.champion.id}>
                <button
                  type="button"
                  className="ban"
                  aria-pressed={places.some((one) => same(chosen, one))}
                  data-champion={each.champion.id}
                  data-place={idOf(place!)}
                  onClick={() => onChoose(place!)}
                  onMouseEnter={() => onPoint(places)}
                  onMouseLeave={() => onPoint([])}
                  onFocus={() => onPoint(places)}
                  onBlur={() => onPoint([])}
                >
                  <Ban page={page} ban={each} attempt={attempt} locale={locale} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {bans.length === 0 && <p className="wait">{judged ? none : follow || (unplaced.them.length > 0 ? t('comparison.bans.wait') : none)}</p>}
      {judged && (bans.length > 0 || answered.length > 0 || follow) && (
        <div className="free">
          {bans.length > 0 && <p className="rest">{t('comparison.bans.rest')}</p>}
          {answered.length > 0 && (
            <>
              <p>{t('comparison.bans.much')}</p>
              <ul>
                {answered.map((each) => {
                  const { role, champion } = each
                  const place: Chosen = { side: 'them', role, champion: champion.id }
                  const use = theirs(each)
                  return (
                    <li key={idOf(place)}>
                      <button type="button" className="link" data-champion={champion.id} data-place={idOf(place)} onClick={() => onChoose(place)}>
                        {champion.name}
                      </button>
                      {t('comparison.free', {
                        share: show(t, locale, 'winRate', 100 * use.share, 0),
                        name: laneOf(page, role).them?.name,
                        reason: t(`comparison.free.${each.reason}`, { answer: each.answer?.name, ...count(locale, use.games) }),
                      })}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
          {follow && <p>{follow}</p>}
        </div>
      )}
    </section>
  )
}

interface BanProps {
  page: ComparisonPage
  ban: BanData
  attempt: string
  locale: string
}

/** spec: SCOUT-015.S1, SCOUT-015.S2, SCOUT-015.S5 */
function Ban({ page, ban: { champion, roles, value, verdict }, attempt, locale }: BanProps) {
  const { t, i18n } = useTranslation()
  const lanes = roles.map((role) => laneOf(page, role))
  const several = lanes.length > 1
  const shares = lanes.map(({ theirs }) => show(t, locale, 'winRate', 100 * theirs.find((each) => each.champion.id === champion.id)!.share, 0))
  const few = lanes.filter(({ them }) => them!.few)
  return (
    <>
      <Portrait champion={champion} attempt={attempt} />
      <span className="label">
        <b>{champion.name}</b>
        <span>{listed(i18n.language, lanes.map(({ role, them }) => `${them!.name}, ${t(`role.${role}`)}`))}</span>
      </span>
      <span className="points">
        <Difference value={whole(value)} digits={0} locale={locale} />
        <span>{several ? allOf(t, lanes.length) : t('comparison.value')}</span>
      </span>
      <span className="why">
        <b>{t(`comparison.${verdict}`)}</b>{' '}
        {several
          ? t('comparison.reason.several', { n: wholeNumber(locale, lanes.length), shares: listed(i18n.language, shares) })
          : t(`comparison.reason.${reasonOf(lanes[0]!, champion.id)}`, { share: shares[0], name: lanes[0]!.us?.name })}
        {few.map(({ role, them }) => {
          const games = count(locale, them!.gamesInRole)
          return <Fragment key={role}> {several ? t('comparison.takes.few', { ...games, name: them!.name }) : t('comparison.reason.few', games)}</Fragment>
        })}
      </span>
    </>
  )
}

/** What makes the most of the value of one enemy. */
function reasonOf({ theirs, us }: Lane, champion: number) {
  const { betterOnIt, harderForUs } = theirs.find((each) => each.champion.id === champion)!.ban!
  const better = betterOnIt >= REASON
  const harder = us !== null && harderForUs >= REASON
  return better && harder ? 'both' : better ? 'better' : harder ? 'harder' : 'share'
}
