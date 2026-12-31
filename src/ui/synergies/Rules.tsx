import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BUILT_IN } from '../../core/labels'
import { isBuiltInRule, type AnswerRule } from '../../core/synergy'
import type { TeamCheck } from '../../core/teamCheck'
import { Choice } from '../Choice'
import { useAnswer } from '../useAnswer'
import { Chip, useLabelName, type Shared } from './common'

interface Draft {
  id: string | null
  /** Two places for each side, the second one can stay empty. */
  they: [string, string]
  we: [string, string]
}
const EMPTY: Draft = { id: null, they: ['', ''], we: ['', ''] }

/** spec: SYN-005, SYN-007 */
export function Rules({ labels, changes }: Shared) {
  const { t } = useTranslation()
  const labelName = useLabelName(labels)
  const [saved, setSaved] = useState(0)
  const [draft, setDraft] = useState(EMPTY)
  const [failed, setFailed] = useState(false)
  /** The ticks as they were clicked: they do not wait for the answer. */
  const [ticked, setTicked] = useState<Partial<Record<TeamCheck, boolean>>>({})
  const [said, say] = useState('')
  const page = useAnswer(() => window.api.getSynergyRules(), [changes, saved])
  if (!page) return null

  async function change(action: Promise<void>, done: string) {
    try {
      await action
      setFailed(false)
      say(done)
      setSaved((count) => count + 1)
    } catch {
      setFailed(true)
    }
  }

  const all = [...BUILT_IN.map((id) => [id, t(`label.${id}`)] as const), ...labels.own.map(({ id, name }) => [id, name] as const)].sort((a, b) => a[1].localeCompare(b[1]))
  const side = (which: 'they' | 'we', place: 0 | 1) => (
    <Choice
      label={t(`syn.rule.${which}.${place}`)}
      value={draft[which][place]}
      options={[['', t(place === 0 ? 'syn.rule.choose' : 'syn.rule.nothing')], ...all]}
      onChange={(value) => {
        const next: [string, string] = [...draft[which]]
        next[place] = value
        setDraft({ ...draft, [which]: next })
      }}
    />
  )
  const chosen = (values: [string, string]) => [...new Set(values.filter(Boolean))]
  const complete = chosen(draft.they).length > 0 && chosen(draft.we).length > 0

  const words = (ids: string[]) => (
    <ul className="chips">
      {ids.map((id) => (
        <Chip key={id} name={labelName(id)} />
      ))}
    </ul>
  )
  const spoken = (rule: AnswerRule) => t('syn.rule.named', { they: rule.they.map(labelName).join(' + '), we: rule.we.map(labelName).join(' + ') })

  return (
    <div className="rulesGrid">
      <p className="said" role="status">
        {said}
      </p>
      {/* spec: SYN-005.S2 SYN-007.S4 — said once for the rules and the checks. */}
      <p className="hint checkedOnce">{t('syn.checked')}</p>
      <section className="panel flush" aria-label={t('syn.rules')}>
        <header>
          <h2>{t('syn.rules')}</h2>
          <span className="hint">{t('syn.rules.two')}</span>
        </header>
        <ul className="rules">
          {page.rules.map((rule) => (
            <li key={rule.id} aria-label={spoken(rule)}>
              <span className="joint">{t('syn.rule.theyHave')}</span>
              {words(rule.they)}
              <span className="joint">{t('syn.rule.weWant')}</span>
              {words(rule.we)}
              <span className="end">
                <span className={`tag ${rule.from}`}>{t(`syn.rule.from.${rule.from}`)}</span>
                {/* spec: SYN-005.S2 — only the rules that came with the app were ever checked. */}
                <small className="hint">{t(isBuiltInRule(rule.id) ? `syn.rule.said.${rule.id}` : 'syn.rule.said.none')}</small>
                <button
                  type="button"
                  className="small"
                  aria-label={t('syn.rule.edit.named', { rule: spoken(rule) })}
                  onClick={() => setDraft({ id: rule.id, they: [rule.they[0]!, rule.they[1] ?? ''], we: [rule.we[0]!, rule.we[1] ?? ''] })}
                >
                  {t('syn.rule.edit')}
                </button>
                <button type="button" className="small" aria-label={t('syn.rule.remove.named', { rule: spoken(rule) })} onClick={() => void change(window.api.removeRule(rule.id), t('syn.rule.removed'))}>
                  {t('syn.rule.remove')}
                </button>
              </span>
            </li>
          ))}
        </ul>
        {page.rules.length === 0 && <p className="note">{t('syn.rules.none')}</p>}
        <div className="ruleForm" role="group" aria-label={t(draft.id === null ? 'syn.rule.new' : 'syn.rule.change')}>
          <span className="joint">{t('syn.rule.theyHave')}</span>
          {side('they', 0)}
          {side('they', 1)}
          <span className="joint">{t('syn.rule.weWant')}</span>
          {side('we', 0)}
          {side('we', 1)}
          <button
            type="button"
            disabled={!complete}
            onClick={() => {
              void change(window.api.saveRule(draft.id, chosen(draft.they), chosen(draft.we)), t('syn.rule.saved'))
              setDraft(EMPTY)
            }}
          >
            {t(draft.id === null ? 'syn.rule.add' : 'syn.rule.save')}
          </button>
          {draft.id !== null && (
            <button type="button" onClick={() => setDraft(EMPTY)}>
              {t('syn.rule.cancel')}
            </button>
          )}
        </div>
        {failed && (
          <p className="error" role="alert">
            {t('syn.failed')}
          </p>
        )}
        <p className="foot">
          <span className="hint">{t('syn.rules.points')}</span>
          {page.removed > 0 && (
            <button type="button" className="small" onClick={() => void change(window.api.restoreRules(), t('syn.rule.restored'))}>
              {t('syn.rule.restore')}
            </button>
          )}
        </p>
      </section>
      <section className="panel flush" aria-label={t('syn.checks')}>
        <header>
          <h2>{t('syn.checks')}</h2>
        </header>
        <ul className="checks">
          {page.checks.map(({ check, on }) => (
            <li key={check}>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={ticked[check] ?? on}
                  onChange={(event) => {
                    setTicked({ ...ticked, [check]: event.target.checked })
                    void change(window.api.setCheck(check, event.target.checked), t('syn.check.saved'))
                  }}
                />
                <strong>{t(`syn.check.${check}`)}</strong>
              </label>
              <small className="hint">{t(`syn.check.${check}.said`)}</small>
            </li>
          ))}
        </ul>
        {/* spec: SYN-007.S4 */}
        <p className="foot">
          <span className="hint">{t('syn.checks.points')}</span>
        </p>
      </section>
    </div>
  )
}
