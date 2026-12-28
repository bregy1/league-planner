import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { OFTEN, sortMatchups } from '../core/stats'
import { OPPONENTS, type Matchup, type OpponentKind } from '../core/types'
import { Edge } from './Breakdown'
import { Champion } from './Champion'
import { Choice } from './Choice'
import { wholeNumber } from './time'
import { Tip } from './Tip'
import { Gold, show } from './values'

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
}

/** spec: STAT-017 */
export function Matchups({ matchups, shown, chosen, onChoose, attempt, locale }: Props) {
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
            <Side key={first} {...{ matchups, first, amount, shown, attempt, locale }} />
          ))}
        </div>
      )}
    </section>
  )
}

interface SideProps extends Pick<Props, 'matchups' | 'shown' | 'attempt' | 'locale'> {
  first: 'hardest' | 'best'
  amount: number
}

function Side({ matchups, first, amount, shown, attempt, locale }: SideProps) {
  const { t } = useTranslation()
  const rows = useMemo(() => sortMatchups(matchups, first).slice(0, amount), [matchups, first, amount])
  return (
    <section className={first} aria-label={t(`matchups.${first}`)}>
      <h3>{t(`matchups.${first}`)}</h3>
      <table className="games">
        <thead>
          <tr>
            <th scope="col">{t('stat.by.opponent')}</th>
            {shown === 'any' && <th scope="col">{t('stat.by.role')}</th>}
            <th scope="col" className="number">{t('stat.games')}</th>
            <th scope="col" className="number">{t('stat.record.short')}</th>
            <th scope="col" className="number">{t('stat.winRate')}</th>
            <th scope="col" className="number">
              <Tip className="sort" text={t('stat.gold.meaning')}>
                {t(shown === 'lane' ? 'stat.gold' : 'matchups.gold')}
              </Tip>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, champions, roles, games, wins, losses, winRate, gold }) => {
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
                  {show(t, locale, 'winRate', winRate)} {shown !== 'duo' && <Edge winRate={winRate} />}
                </td>
                <td className="number">
                  <Gold value={gold} t={t} locale={locale} />
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
