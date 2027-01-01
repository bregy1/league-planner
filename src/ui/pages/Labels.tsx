import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BUILT_IN, changedBy, labelsOf, MEANING_LENGTH, nameProblem, type NameProblem } from '../../core/labels'
import type { LabelsPage } from '../../core/types'
import { Portrait } from '../Champion'
import { Dialog } from '../Dialog'
import { Finder } from '../labels/Finder'
import { ChampionView, LabelView, matching, type LabelShown, type Shared } from '../labels/Views'
import { pictureAttempt } from '../PageBar'
import { PageName } from '../PageName'
import { OvertakenOn } from '../shared/News'
import { stays } from '../stays'
import type { TeamProps } from '../teams'
import { Tip } from '../Tip'

interface Target {
  kind: 'label' | 'champion'
  id: string
}
/** What was opened last stays so while the app runs. */
let lastOpened: Target | null = null

/** SCR-labels. spec: SCOUT-038 to SCOUT-041, SCOUT-049 */
export function Labels({ status, sync }: TeamProps) {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<LabelsPage>()
  const [opened, setOpened] = useState(lastOpened)
  const [search, setSearch] = useState('')
  const [problem, setProblem] = useState<NameProblem | null>(null)
  const [dialog, setDialog] = useState<'reset' | 'edit' | 'delete' | null>(null)
  const [failed, setFailed] = useState(false)
  const [unread, setUnread] = useState(false)
  const [said, say] = useState('')
  const creating = useRef(false)
  const searchField = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  /** What was opened from the right side is gone from there, so the keyboard goes on at the name of what came. */
  const toHeading = useRef(false)

  const latest = useRef(0)
  const load = useCallback(async () => {
    const request = ++latest.current
    try {
      const answer = await window.api.getLabels()
      if (request !== latest.current) return
      setData(answer)
      setUnread(false)
    } catch {
      if (request === latest.current) setUnread(true)
    }
  }, [])
  useEffect(() => void load(), [status, load])
  useEffect(() => {
    if (!toHeading.current || !heading.current) return
    toHeading.current = false
    heading.current.focus()
  })

  const own = data?.own
  const labels: LabelShown[] = useMemo(
    () =>
      [
        ...BUILT_IN.map((id) => ({ id, name: t(`label.${id}`), meaning: t(`label.${id}.meaning`), own: false })),
        ...(own ?? []).map((label) => ({ ...label, own: true })),
      ].sort((a, b) => a.name.localeCompare(b.name)),
    [own, t],
  )
  const counts = useMemo(() => {
    const found = new Map<string, number>()
    for (const champion of data?.champions ?? []) for (const label of labelsOf(champion)) found.set(label, (found.get(label) ?? 0) + 1)
    return found
  }, [data])

  const notRead = unread && (
    <p className="error" role="alert">
      {t('labels.failed.load')}{' '}
      <button className="small" type="button" onClick={() => void load()}>
        {t('data.tryAgain')}
      </button>
    </p>
  )
  if (!data)
    return notRead ? (
      <>
        <header ref={stays} className="bar">
          <div className="top">
            <PageName page="labels" />
          </div>
        </header>
        {notRead}
      </>
    ) : null
  const attempt = pictureAttempt(status, sync)
  const countOf = ({ id }: LabelShown) => counts.get(id) ?? 0
  const champion = opened?.kind === 'champion' ? data.champions.find(({ id }) => String(id) === opened.id) : undefined
  const label = champion
    ? undefined
    : (labels.find(({ id }) => opened?.kind === 'label' && id === opened.id) ?? labels.reduce((most, each) => (countOf(each) > countOf(most) ? each : most)))

  function open(next: Target | null) {
    lastOpened = next
    setOpened(next)
  }
  // Pinned once it is there: with every change another label could have the most champions.
  if (!opened && label) open({ kind: 'label', id: label.id })
  /** The page follows the click at once, and then what is stored. */
  function store(next: (data: LabelsPage) => LabelsPage, action: () => Promise<unknown>) {
    latest.current++
    setData((now) => now && next(now))
    setFailed(false)
    void action()
      .catch(() => setFailed(true))
      .finally(load)
  }
  const change: Shared['onChange'] = (changed, { id, name }, has) => {
    say(t(has ? 'labels.said.added' : 'labels.said.removed', { label: name, champion: changed.name }))
    store(
      (now) => ({
        ...now,
        champions: now.champions.map((each) => (each.id === changed.id ? { ...each, ...changedBy(each, id, has) } : each)),
        given: has ? [...now.given, { championId: changed.id, label: id }] : now.given,
      }),
      () => window.api.setLabel(changed.id, id, has),
    )
  }
  /** Every name a label goes by. Those that came with the app have one in each language. */
  const names = [
    ...['en', 'de'].flatMap((language) => BUILT_IN.map((id) => ({ id, name: i18n.getFixedT(language)(`label.${id}`) }))),
    ...data.own,
  ]
  /** spec: SCOUT-038.S6, SCOUT-041.S1, SCOUT-041.S2 */
  async function create() {
    const found = nameProblem(search, names.map(({ name }) => name))
    setProblem(found === 'taken' ? null : found)
    if (found === 'empty' || found === 'long' || creating.current) return
    let id: string
    if (found === 'taken') id = names.find(({ name }) => name.toLocaleLowerCase() === search.trim().toLocaleLowerCase())!.id
    else {
      creating.current = true
      setFailed(false)
      try {
        const saved = await window.api.saveOwnLabel(null, search, '')
        if ('problem' in saved) return setProblem(saved.problem)
        await load()
        id = saved.id
      } catch {
        return setFailed(true)
      } finally {
        creating.current = false
      }
      say(t('labels.said.created', { label: search.trim() }))
    }
    setSearch('')
    toHeading.current = true
    open({ kind: 'label', id })
  }

  const changes = data.champions.reduce((sum, { added, removed }) => sum + added.length + removed.length, 0)
  const labelItems = matching(labels, search).map((each) => ({
    key: `label-${each.id}`,
    content: (
      <>
        <span>{each.name}</span>
        <small>{countOf(each)}</small>
      </>
    ),
  }))
  const championItems = search
    ? matching(data.champions, search).map((each) => ({
        key: `champion-${each.id}`,
        content: (
          <>
            <Portrait champion={each} attempt={attempt} lazy />
            <span>{each.name}</span>
          </>
        ),
      }))
    : []
  const shared: Shared = {
    ...{ data, labels, attempt, heading },
    onOpen(kind, id) {
      toHeading.current = true
      open({ kind, id })
    },
    onChange: change,
  }
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="labels" />
          <Tip className="help" label={t('labels.help')} text={t('labels.help.text', { facts: t('nav.facts'), matches: t('nav.matches'), synergies: t('nav.synergies') })}>
            ?
          </Tip>
          <p className="hint">{t('labels.about')}</p>
          <span className="changes">{changes > 0 ? t('labels.changed', { count: changes }) : t('labels.changed.none')}</span>
          {changes > 0 && (
            <button type="button" onClick={() => setDialog('reset')}>
              {t('labels.reset')}
            </button>
          )}
        </div>
      </header>
      <span className="said" role="status">
        {said}
      </span>
      <OvertakenOn page="labels" changes={[data]} />
      {failed && (
        <p className="error" role="alert">
          {t('labels.failed')}
        </p>
      )}
      {notRead}
      <div className="labelling">
        <div className="panel flush all">
          <Finder
            id="labels-search"
            label={t('labels.search')}
            value={search}
            onChange={(value) => {
              setSearch(value)
              setProblem(null)
            }}
            groups={[
              { heading: t('labels.group.labels'), items: labelItems },
              { heading: t('labels.group.champions'), items: championItems },
            ]}
            onPick={(key) => {
              const at = key.indexOf('-')
              open({ kind: key.slice(0, at) as Target['kind'], id: key.slice(at + 1) })
            }}
            open={champion ? `champion-${champion.id}` : `label-${label!.id}`}
            input={searchField}
          />
          {search !== '' && (
            <div className="create">
              {labelItems.length + championItems.length === 0 && <p className="hint">{t('labels.nothing')}</p>}
              <button type="button" onClick={() => void create()}>
                {t('labels.create', { name: search.trim() })}
              </button>
              {problem && (
                <p className="error" role="alert">
                  {t(`labels.problem.${problem}`)}
                </p>
              )}
            </div>
          )}
        </div>
        {champion ? (
          <ChampionView key={champion.id} {...shared} champion={champion} />
        ) : (
          <LabelView
            key={label!.id}
            {...shared}
            label={label!}
            actions={
              label!.own && (
                <>
                  <button type="button" onClick={() => setDialog('edit')}>
                    {t('labels.edit')}
                  </button>
                  <button type="button" onClick={() => setDialog('delete')}>
                    {t('labels.delete')}
                  </button>
                </>
              )
            }
          />
        )}
      </div>
      {(dialog === 'reset' || (dialog === 'delete' && label)) && (
        <Dialog title={dialog === 'reset' ? t('labels.reset.title') : t('labels.delete.title', { label: label!.name })} onClose={() => setDialog(null)}>
          {(end) => (
            <>
              <p>{dialog === 'reset' ? t('labels.reset.text', { count: changes }) : t('labels.delete.text', { count: countOf(label!) })}</p>
              <div className="row">
                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    end()
                    if (dialog === 'reset') {
                      say(t('labels.said.reset'))
                      store(
                        (now) => ({ ...now, given: [], champions: now.champions.map((each) => ({ ...each, added: [], removed: [] })) }),
                        () => window.api.resetLabels(),
                      )
                    } else {
                      const gone = label!
                      say(t('labels.said.deleted', { label: gone.name }))
                      open(null)
                      store(
                        (now) => ({ ...now, own: now.own.filter(({ id }) => id !== gone.id) }),
                        () => window.api.deleteOwnLabel(gone.id),
                      )
                    }
                    // What opened the question can be gone with it.
                    searchField.current?.focus({ preventScroll: true })
                  }}
                >
                  {t(dialog === 'reset' ? 'labels.reset' : 'labels.delete')}
                </button>
                <button type="button" onClick={end}>
                  {t('labels.cancel')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
      {dialog === 'edit' && label && (
        <Dialog title={t('labels.edit.title')} onClose={() => setDialog(null)}>
          {(end) => (
            <EditLabel
              label={label}
              taken={names.filter(({ id }) => id !== label.id).map(({ name }) => name)}
              onSaved={() => {
                void load()
                end()
              }}
              onCancel={end}
            />
          )}
        </Dialog>
      )}
    </>
  )
}

interface EditProps {
  label: LabelShown
  /** The names of all other labels. */
  taken: string[]
  onSaved(): void
  onCancel(): void
}

/** spec: SCOUT-041.S3, SCOUT-041.S6 */
function EditLabel({ label, taken, onSaved, onCancel }: EditProps) {
  const { t } = useTranslation()
  const [name, setName] = useState(label.name)
  const [meaning, setMeaning] = useState(label.meaning)
  const [problem, setProblem] = useState<NameProblem | null>(null)
  const [failed, setFailed] = useState(false)
  const saving = useRef(false)
  async function save() {
    const found = nameProblem(name, taken)
    if (found) return setProblem(found)
    if (saving.current) return
    saving.current = true
    setFailed(false)
    try {
      const saved = await window.api.saveOwnLabel(label.id, name, meaning)
      if ('problem' in saved) setProblem(saved.problem)
      else onSaved()
    } catch {
      setFailed(true)
    } finally {
      saving.current = false
    }
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label className="field">
        {t('labels.name')}
        <input autoFocus value={name} aria-invalid={problem !== null} onChange={({ target }) => setName(target.value)} />
      </label>
      <label className="field">
        {t('labels.meaning')}
        <input value={meaning} maxLength={MEANING_LENGTH} onChange={({ target }) => setMeaning(target.value)} />
      </label>
      {problem && (
        <p className="error" role="alert">
          {t(`labels.problem.${problem}`)}
        </p>
      )}
      {failed && (
        <p className="error" role="alert">
          {t('labels.failed')}
        </p>
      )}
      <div className="row">
        <button className="primary" type="submit">
          {t('labels.save')}
        </button>
        <button type="button" onClick={onCancel}>
          {t('labels.cancel')}
        </button>
      </div>
    </form>
  )
}
