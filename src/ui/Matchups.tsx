import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES } from '../core/match'
import { OFTEN, sortMatchups } from '../core/stats'
import { OPPONENTS, type Matchup, type OpponentKind } from '../core/types'
import { Champion } from './Champion'
import { Choice } from './Choice'
import { Scroll } from './Scroll'
import { SortHeading, useSorting } from './SortHeading'
import { wholeNumber } from './time'
import { balance, Gold } from './values'
import { WinRate } from './WinRate'

/** Rows before all are asked for. */
const FIRST = 7

interface Props {
  matchups: Matchup[]
  /** The kind the rows are about. The chosen one is ahead of it until the answer is there. */
  shown: OpponentKind
  chosen: OpponentKind
  onChoose(kind: OpponentKind): void
  attempt: string
  locale: string
  /** On the profile of somebody else. */
  ofOther?: boolean
}

/** spec: STAT-017 */
export function Matchups({ matchups, shown, chosen, onChoose, attempt, locale, ofOther }: Props) {
  const { t } = useTranslation()
  const [all, setAll] = useState(false)
  const amount = all ? matchups.length : FIRST
  return (
    <section className="panel flush foes" aria-label={t('matchups')}>
      <header>
        <h2>{t('matchups')}</h2>
        <Choice
          label={t('matchups.kind')}
          value={chosen}
          options={OPPONENTS.map((kind) => [kind, t(`matchups.${kind}`)])}
          onChange={onChoose}
        />
        <span className="hint">{t('matchups.hint', { n: OFTEN })}</span>
        {matchups.length > FIRST && (
          <button className="quiet" type="button" onClick={() => setAll(!all)}>
            {all ? t('matchups.fewer') : t('matchups.all', { n: wholeNumber(locale, matchups.length) })}
          </button>
        )}
      </header>
      {matchups.length === 0 ? (
        <p className="note">{t('matchups.none')}</p>
      ) : (
        <div className="sides">
          {(['hardest', 'best'] as const).map((first) => (
            // Another kind of opponent has other columns.
            <Side key={`${first} ${shown}`} {...{ matchups, first, amount, shown, attempt, locale, ofOther }} />
          ))}
        </div>
      )}
    </section>
  )
}

interface SideProps extends Pick<Props, 'matchups' | 'shown' | 'attempt' | 'locale' | 'ofOther'> {
  first: 'hardest' | 'best'
  amount: number
}

function Side({ matchups, first, amount, shown, attempt, locale, ofOther }: SideProps) {
  const { t } = useTranslation()
  const rows = useMemo(() => sortMatchups(matchups, first).slice(0, amount), [matchups, first, amount])
  const { sorted, by } = useSorting({
    name: ({ champions }: Matchup) => champions.map(({ name }) => name).join(),
    role: ({ roles }) => (roles[0] ? ROLES.indexOf(roles[0]) : null),
    games: ({ games }) => games,
    record: balance,
    winRate: ({ winRate }) => winRate,
    gold: ({ gold }) => gold,
  })
  return (
    <section className={first} aria-label={t(`matchups.${first}`)}>
      <h3>{t(`matchups.${first}`)}</h3>
      <Scroll rows={rows.length} label={t(`matchups.${first}`)}>
        <table className="games">
          <thead>
            <tr>
              <SortHeading {...by} column="name" text={t('stat.by.opponent')} rising />
              {shown === 'any' && <SortHeading {...by} column="role" text={t('stat.by.role')} rising />}
              <SortHeading {...by} column="games" text={t('stat.games')} className="number" />
              <SortHeading {...by} column="record" text={t('stat.record.short')} className="number" />
              <SortHeading {...by} column="winRate" text={t('stat.winRate')} className="number" />
              <SortHeading {...by} column="gold" text={t(shown === 'lane' ? 'stat.gold' : 'matchups.gold')} meaning={t('stat.gold.meaning', { context: ofOther ? 'profile' : undefined })} className="number" />
            </tr>
          </thead>
          <tbody>
            {sorted(rows).map(({ key, champions, roles, games, wins, losses, winRate, gold }) => {
              const played = roles.map((role) => t(`role.${role}`)).join(', ') || t('source.none')
              return (
                <tr key={key} className={games < OFTEN ? 'few' : undefined}>
                  <th scope="row">
                    <span className="pairOf">
                      {champions.map((champion) => (
                        <Champion key={champion.id} champion={champion} attempt={attempt} />
                      ))}
                    </span>
                  </th>
                  {shown === 'any' && (
                    <td className="roles" title={played}>
                      {played}
                    </td>
                  )}
                  <td className="number played">{wholeNumber(locale, games)}</td>
                  <td className="number">{`${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}`}</td>
                  <td className="number">
                    <WinRate value={winRate} games={games} locale={locale} />
                  </td>
                  <td className="number">
                    <Gold value={gold} t={t} locale={locale} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Scroll>
    </section>
  )
}
