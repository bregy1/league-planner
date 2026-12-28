import { useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../core/match'
import { GOAL, NOTE_LENGTH, type Learning } from '../core/types'
import { Champion } from './Champion'
import { ChampionSearch, championNamed } from './ChampionSearch'
import { Dialog } from './Dialog'
import { count, wholeNumber } from './time'
import { useAnswer } from './useAnswer'

interface Props {
  /** The entry to change, or null to add a champion. */
  entry: Learning | null
  plan: Learning[]
  attempt: string
  locale: string
  onClose(): void
}

/** The dialog of SCR-pool. spec: POOL-007.S1, POOL-007.S4, POOL-007.S5, POOL-007.S7 */
export function PlanDialog({ entry, plan, attempt, locale, onClose }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const champions = useAnswer(() => window.api.getChampions(), []) ?? []
  const playedIn = useAnswer(() => window.api.getPlayedIn(), []) ?? {}
  const [role, setRole] = useState<Role | null>(null)
  const [name, setName] = useState('')
  const [goal, setGoal] = useState(String(entry?.goal ?? GOAL.standard))
  const [note, setNote] = useState(entry?.note ?? '')
  /** What is wrong is said after the first try, and then until it is right. */
  const [tried, setTried] = useState(false)
  const [failed, setFailed] = useState(false)

  const inRole = (role && playedIn[role])?.flatMap((id) => champions.find((each) => each.id === id) ?? [])
  const taken = new Set(plan.map(({ champion }) => champion.id))
  const champion = entry?.champion ?? championNamed(champions, name)
  const games = Number(goal)
  const text = note.trim()
  const problems = {
    champion: !champion ? t('pool.dialog.unknown') : !entry && taken.has(champion.id) ? t('pool.dialog.taken', { name: champion.name }) : '',
    goal: Number.isInteger(games) && games >= GOAL.least && games <= GOAL.most ? '' : t('pool.dialog.goal.wrong', GOAL),
    note: text.length <= NOTE_LENGTH ? '' : t('pool.dialog.note.tooLong', { most: NOTE_LENGTH, n: wholeNumber(locale, text.length) }),
  }
  type Field = keyof typeof problems
  const field = (name: Field) => ({
    id: `${id}-${name}`,
    'aria-invalid': tried && problems[name] !== '',
    'aria-describedby': `${id}-${name}-error`,
  })
  const error = (name: Field) => (
    <p className="error" id={`${id}-${name}-error`} role="alert">
      {tried && problems[name]}
    </p>
  )

  /** spec: POOL-007.S7 */
  function chooseRole(next: Role | null) {
    setRole(next)
    setName('')
    const search = form.current!.querySelector<HTMLElement>(`[id="${id}-champion"]`)!
    search.focus()
    if (next) search.click()
  }

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    setTried(true)
    const wrong = (Object.keys(problems) as Field[]).find((name) => problems[name])
    if (wrong) return form.current?.querySelector<HTMLElement>(`[id="${id}-${wrong}"]`)?.focus()
    setFailed(false)
    try {
      await window.api.savePlan(champion!.id, games, text)
    } catch {
      return setFailed(true)
    }
    close()
  }

  return (
    <Dialog title={t(entry ? 'pool.plan.change' : 'pool.plan.add')} onClose={onClose}>
      {(close) => (
        <form ref={form} className="planForm" noValidate onSubmit={(event) => void submit(event, close)}>
          {entry ? (
            <Champion champion={entry.champion} attempt={attempt} />
          ) : (
            <div>
              <label htmlFor={`${id}-champion`}>{t('pool.dialog.champion')}</label>
              {/* spec: POOL-007.S8 */}
              {Object.keys(playedIn).length > 0 && (
                <div className="roleTabs" role="group" aria-label={t('pool.dialog.role')}>
                  {[null, ...ROLES].map((each) => (
                    <button key={each} type="button" aria-pressed={each === role} onClick={() => chooseRole(each)}>
                      {t(each ? `role.${each}` : 'filter.role.all')}
                    </button>
                  ))}
                </div>
              )}
              {inRole && <p className="hint">{t('pool.dialog.role.about', count(locale, inRole.length))}</p>}
              <ChampionSearch
                id={`${id}-champion`}
                invalid={tried && problems.champion !== ''}
                describedBy={`${id}-champion-error`}
                autoFocus
                placeholder={t('pool.dialog.search')}
                value={name}
                onChange={setName}
                onChoose={(chosen) => setName(chosen.name)}
                champions={inRole ?? champions}
                all={inRole !== undefined}
                {...{ taken, attempt }}
              />
              {error('champion')}
            </div>
          )}
          <div>
            <label htmlFor={`${id}-goal`}>{t('pool.dialog.goal')}</label>
            <input
              {...field('goal')}
              type="number"
              min={GOAL.least}
              max={GOAL.most}
              autoFocus={entry !== null}
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
            />
            {error('goal')}
          </div>
          <div>
            <label htmlFor={`${id}-note`}>{t('pool.plan.note')}</label>
            <textarea {...field('note')} rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
            {error('note')}
          </div>
          <p className="error" role="alert">
            {failed && t('pool.dialog.failed')}
          </p>
          <div className="row">
            <button className="primary" type="submit">
              {t(entry ? 'pool.dialog.save' : 'pool.dialog.add')}
            </button>
            <button type="button" onClick={close}>
              {t('pool.dialog.cancel')}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
