import { useTranslation } from 'react-i18next'
import type { Answered, ComparisonPage, TheirChampion } from '../../core/team'
import { Portrait } from '../Champion'
import { publicHints } from '../PublicNumbers'
import { count } from '../time'
import { Tip } from '../Tip'
import { Difference, show } from '../values'
import { idOf, laneOf, same, whole, type Chosen } from './chosen'

/** From here on a part of the ban value is a reason for it. */
const REASON = 1

interface Props {
  page: ComparisonPage
  chosen: Chosen | null
  onChoose(chosen: Chosen): void
  /** Marks the champion on the board as long as one points at its ban. */
  onPoint(chosen: Chosen | null): void
  attempt: string
  locale: string
}

/** What is worth a ban, and what is played much and needs none. spec: SCOUT-013, SCOUT-015 */
export function Bans({ page, chosen, onChoose, onPoint, attempt, locale }: Props) {
  const { t } = useTranslation()
  const { lanes, bans, answered } = page
  const waiting = lanes.filter(({ them }) => them?.stage === 'mastery').map(({ them }) => them!.name)
  const follow = waiting.length > 0 && t('comparison.follow', { names: waiting.join(', ') })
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
            const place: Chosen = { side: 'them', role: each.role, champion: each.champion.id }
            return (
              <li key={idOf(place)}>
                <button
                  type="button"
                  className="ban"
                  aria-pressed={same(chosen, place)}
                  data-champion={each.champion.id}
                  data-place={idOf(place)}
                  onClick={() => onChoose(place)}
                  onMouseEnter={() => onPoint(place)}
                  onMouseLeave={() => onPoint(null)}
                  onFocus={() => onPoint(place)}
                  onBlur={() => onPoint(null)}
                >
                  <Ban page={page} role={each.role} use={theirs(each)} attempt={attempt} locale={locale} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {bans.length === 0 && <p className="wait">{judged || !follow ? t('comparison.bans.none') : follow}</p>}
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
  role: Answered['role']
  use: TheirChampion
  attempt: string
  locale: string
}

/** spec: SCOUT-015.S1, SCOUT-015.S2 */
function Ban({ page, role, use: { champion, share, ban }, attempt, locale }: BanProps) {
  const { t } = useTranslation()
  const { them, us } = laneOf(page, role)
  const { betterOnIt, harderForUs, value, verdict } = ban!
  const better = betterOnIt >= REASON
  const harder = us !== null && harderForUs >= REASON
  const reason = better && harder ? 'both' : better ? 'better' : harder ? 'harder' : 'share'
  return (
    <>
      <Portrait champion={champion} attempt={attempt} />
      <span className="label">
        <b>{champion.name}</b>
        <span>{`${them!.name}, ${t(`role.${role}`)}`}</span>
      </span>
      <span className="points">
        <Difference value={whole(value)} digits={0} locale={locale} />
        <span>{t('comparison.value')}</span>
      </span>
      <span className="why">
        <b>{t(`comparison.${verdict}`)}</b> {t(`comparison.reason.${reason}`, { share: show(t, locale, 'winRate', 100 * share, 0), name: us?.name })}
        {them!.few && <> {t('comparison.reason.few', count(locale, them!.gamesInRole))}</>}
      </span>
    </>
  )
}
