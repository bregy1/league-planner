import { useTranslation } from 'react-i18next'
import { PAGE, type AnswerRow } from '../../core/synergy'
import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'
import { Choice } from '../Choice'
import { PublicSources } from '../PublicNumbers'
import { stays } from '../stays'
import { useAnswer } from '../useAnswer'
import { Chip, emptyReason, Filters, Labels, More, Numbers, Signed, TogetherHead, Two, useLabelName, type Shared } from './common'

/** spec: SYN-004 */
export function Answers({ view, onView, locale, attempt, labels, changes }: Shared) {
  const { t } = useTranslation()
  const labelName = useLabelName(labels)
  const { lane, ours, theirs, answerCount } = view
  const query = { lane, theirs, ours, count: answerCount }
  const page = useAnswer(() => window.api.getSynergyAnswers(query), [JSON.stringify(query), changes])
  if (!page) return null
  const { rows, total, onlyBad, numbers, choices } = page
  const them = page.theirs
  const roles = lane.split('+')

  const pick = (place: 0 | 1, champion: Champion) => (
    <>
      <Portrait champion={champion} attempt={attempt} />
      <Choice
        label={t('syn.theirs.role', { role: t(`role.${roles[place]}`) })}
        value={String(champion.id)}
        options={choices[place].map(({ id, name }) => [String(id), name])}
        onChange={(value) => {
          const next: [number, number] = [them!.a.id, them!.b.id]
          next[place] = Number(value)
          onView({ theirs: next, answerCount: PAGE })
        }}
      />
    </>
  )
  return (
    <>
      <div ref={stays} className="synFilters stays">
        <Filters view={view} onView={onView} />
      </div>
      <Numbers numbers={numbers} />
      {them && (
        <section className="panel theirPair" aria-label={t('syn.theirs')}>
          <h2>{t('syn.theirs')}</h2>
          {pick(0, them.a)}
          {pick(1, them.b)}
          <span className="end">
            {them.together === null ? (
              <span className="hint">{t('syn.pair.unknown')}</span>
            ) : (
              <>
                {t('syn.column.together')} <Signed value={them.together} locale={locale} />
              </>
            )}
          </span>
          <div className="theirLabels">
            <Labels champion={them.a} labels={labels} />
            <Labels champion={them.b} labels={labels} />
          </div>
        </section>
      )}
      <section className="panel flush" aria-label={t('syn.against')}>
        <header>
          <h2>{t('syn.against')}</h2>
          <span className="hint">{t('syn.against.half')}</span>
        </header>
        {rows.length === 0 ? (
          <p className="note">{t(emptyReason(numbers, ours, onlyBad), { count: numbers.toCome })}</p>
        ) : (
          <>
            <table className="synTable">
              <thead>
                <tr>
                  <th>{t('syn.column.pair')}</th>
                  <th className="number">{t('syn.column.total')}</th>
                  <th className="number">{t('syn.column.against')}</th>
                  <th className="number">
                    <TogetherHead />
                  </th>
                  <th>{t('syn.column.matchups')}</th>
                  <th>{t('syn.column.rule')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <Answering key={`${row.a.id} ${row.b.id}`} {...{ row, locale, attempt, labelName }} />
                ))}
              </tbody>
            </table>
            <More shown={rows.length} total={total} locale={locale} onMore={() => onView({ answerCount: answerCount + PAGE })} />
          </>
        )}
      </section>
      <p className="hint">{t('syn.strength')}</p>
      {/* spec: SYN-004.S7 */}
      <PublicSources state={page.public} patch={null} />
    </>
  )
}

function Answering({ row, locale, attempt, labelName }: { row: AnswerRow; locale: string; attempt: string; labelName(id: string): string }) {
  const { t } = useTranslation()
  return (
    <tr>
      <th scope="row">
        <Two a={row.a} b={row.b} attempt={attempt} />
        {row.unknownPair && <small className="hint">{t('syn.pair.unknown')}</small>}
        {row.known < 3 && <small className="hint">{t('syn.answering.known', { n: row.known })}</small>}
      </th>
      <td className="number total">
        <Signed value={row.total} locale={locale} />
      </td>
      <td className="number">
        <Signed value={row.answer} locale={locale} />
      </td>
      <td className="number">
        <Signed value={row.together} locale={locale} />
      </td>
      <td>
        <ul className="matchups">
          {row.matchups.map(({ ours, theirs, points }) => (
            <li key={`${ours.id} ${theirs.id}`}>
              <span className="hint">{t('syn.into', { ours: ours.name, theirs: theirs.name })}</span>
              {/* spec: SYN-004.S2 */}
              {points === null ? <span className="missing">{t('syn.into.missing')}</span> : <Signed value={points} locale={locale} />}
            </li>
          ))}
        </ul>
      </td>
      <td>
        {/* spec: SYN-004.S3 */}
        {row.rules.length === 0 ? (
          // Most rows meet none: the field stays empty, and says so to a screen reader.
          <span className="said">{t('syn.rule.none')}</span>
        ) : (
          row.rules.map((rule) => (
            <div key={rule.id} className="met">
              <ul className="chips" aria-label={t('syn.rule.we')}>
                {rule.we.map((id) => (
                  <Chip key={id} name={labelName(id)} />
                ))}
              </ul>
              <span className={`tag ${rule.from}`}>{t(`syn.rule.from.${rule.from}`)}</span>
            </div>
          ))
        )}
      </td>
    </tr>
  )
}
