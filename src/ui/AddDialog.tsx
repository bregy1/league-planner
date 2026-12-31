import { useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../core/match'
import { ADDED_STATUSES, type AddedStatus, type Learning, type PoolOffer } from '../core/types'
import { Portrait } from './Champion'
import { ChampionField } from './ChampionField'
import { championNamed } from './ChampionSearch'
import { Dialog } from './Dialog'
import { useAnswer } from './useAnswer'
import { points } from './values'

interface Props {
  offer: PoolOffer
  plan: Learning[]
  attempt: string
  locale: string
  onClose(): void
}

/** Puts a champion into the pool, also one never played. spec: POOL-011 */
export function AddDialog({ offer, plan, attempt, locale, onClose }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const champions = useAnswer(() => window.api.getChampions(), []) ?? []
  const [name, setName] = useState('')
  /** Chosen by hand. A new champion brings its own role again. */
  const [picked, setPicked] = useState<Role | null>(null)
  const [status, setStatus] = useState<AddedStatus>('main')
  const [tried, setTried] = useState(false)
  const [failed, setFailed] = useState(false)

  const champion = championNamed(champions, name)
  const role = picked ?? (champion && offer.roles[champion.id]) ?? null
  const problems = {
    champion: champion ? '' : t('pool.dialog.unknown'),
    role: role ? '' : t('pool.add.role.missing'),
  }
  type Field = keyof typeof problems
  const error = (field: Field) => (
    <p className="error" id={`${id}-${field}-error`} role="alert">
      {tried && problems[field]}
    </p>
  )

  function chooseName(next: string) {
    setName(next)
    setPicked(null)
  }

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    setTried(true)
    const wrong = (Object.keys(problems) as Field[]).find((field) => problems[field])
    if (wrong) return form.current?.querySelector<HTMLElement>(`[id="${id}-${wrong}"]`)?.focus()
    setFailed(false)
    try {
      await window.api.addToPool(champion!.id, status, role!)
    } catch {
      // spec: POOL-011.S9
      return setFailed(true)
    }
    close()
  }

  return (
    <Dialog title={t('pool.add')} onClose={onClose}>
      {(close) => (
        <form ref={form} className="planForm" noValidate onSubmit={(event) => void submit(event, close)}>
          <div>
            <ChampionField
              id={`${id}-champion`}
              value={name}
              onChange={chooseName}
              invalid={tried && problems.champion !== ''}
              describedBy={`${id}-champion-error`}
              {...{ champions, attempt, locale }}
            />
            {error('champion')}
            {/* spec: POOL-011.S5 */}
            <p className="hint" role="status">
              {champion && plan.some((each) => each.champion.id === champion.id) && t('pool.add.planned', { name: champion.name })}
            </p>
          </div>
          {/* spec: POOL-011.S8 */}
          {offer.mastered.length > 0 && (
            <div className="quick" role="group" aria-labelledby={`${id}-quick`}>
              <p id={`${id}-quick`}>{t('pool.add.mastery')}</p>
              {offer.mastered.map((each) => (
                <button key={each.champion.id} type="button" aria-pressed={each.champion.id === champion?.id} onClick={() => chooseName(each.champion.name)}>
                  <Portrait champion={each.champion} attempt={attempt} />
                  <span>{each.champion.name}</span>
                  <small>{points(t, locale, each.points)}</small>
                </button>
              ))}
            </div>
          )}
          <div>
            <label htmlFor={`${id}-role`}>{t('pool.add.role')}</label>
            <select
              id={`${id}-role`}
              aria-invalid={tried && problems.role !== ''}
              aria-describedby={`${id}-role-error`}
              value={role ?? ''}
              onChange={(event) => setPicked(event.target.value as Role)}
            >
              {!role && <option value="" />}
              {ROLES.map((each) => (
                <option key={each} value={each}>
                  {t(`role.${each}`)}
                </option>
              ))}
            </select>
            {error('role')}
          </div>
          <fieldset>
            <legend>{t('pool.add.status')}</legend>
            {ADDED_STATUSES.map((each) => (
              <label key={each}>
                <input type="radio" name={`${id}-status`} checked={each === status} onChange={() => setStatus(each)} />
                {t(`pool.status.${each}`)}
              </label>
            ))}
          </fieldset>
          <p className="error" role="alert">
            {failed && t('pool.add.failed')}
          </p>
          <div className="row">
            <button className="primary" type="submit">
              {t('pool.dialog.add')}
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
