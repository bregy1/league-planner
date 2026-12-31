import { useRef, useState, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { isTakeable, labelsOf, ONE_OF, suggestChampions, suggestLabels } from '../../core/labels'
import type { LabelsPage } from '../../core/types'
import { Portrait } from '../Champion'
import { plain } from '../ChampionSearch'
import { Finder } from './Finder'

export interface LabelShown {
  id: string
  name: string
  meaning: string
  own: boolean
}
type Champion = LabelsPage['champions'][number]

export interface Shared {
  data: LabelsPage
  /** All labels, by name. */
  labels: LabelShown[]
  attempt: string
  heading: Ref<HTMLHeadingElement>
  onOpen(kind: 'label' | 'champion', id: string): void
  /** Gives the champion the label, or takes it away. */
  onChange(champion: Champion, label: LabelShown, has: boolean): void
}

/** Those with the text in their name, the ones that begin with it first. */
export function matching<Named extends { name: string }>(all: Named[], text: string): Named[] {
  const wanted = plain(text)
  const begins = ({ name }: Named) => Number(plain(name).startsWith(wanted))
  return all.filter(({ name }) => plain(name).includes(wanted)).toSorted((a, b) => begins(b) - begins(a))
}

interface AdderProps {
  label: string
  /** What can still be added. */
  open: { key: string; name: string; content: ReactNode }[]
  suggested: string[]
  onAdd(key: string): void
  input: Ref<HTMLInputElement>
}

/** The search for adding, and in its place while nothing is typed up to eight suggestions that take one click. spec: SCOUT-040 */
function Adder({ label, open, suggested, onAdd, input }: AdderProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const found = text ? matching(open, text) : []
  const offered = suggested.flatMap((key) => open.find((each) => each.key === key) ?? [])
  function add(key: string) {
    setText('')
    onAdd(key)
  }
  return (
    <div className="adder">
      <Finder id="labels-add" label={label} value={text} onChange={setText} groups={[{ items: found }]} onPick={add} input={input} />
      {text && found.length === 0 && <p className="hint">{t('labels.add.none')}</p>}
      {!text && offered.length > 0 && (
        <div className="suggested" role="group" aria-label={t('labels.suggested')}>
          <span className="hint">{t('labels.suggested')}</span>
          {offered.map(({ key, name, content }) => (
            <button key={key} type="button" className="chip" aria-label={t('labels.add.named', { name })} onClick={() => add(key)}>
              <span aria-hidden="true">+</span>
              {content}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** A sign and words, so that it does not hang on a colour. */
function ByHand() {
  const { t } = useTranslation()
  return (
    <span className="byHand" title={t('labels.byHand')}>
      <span aria-hidden="true">✎</span>
      <span className="said">{t('labels.byHand')}</span>
    </span>
  )
}

/** spec: SCOUT-038.S3, SCOUT-038.S7, SCOUT-040.S2 */
export function LabelView({ label, actions, data, labels, attempt, heading, onOpen, onChange }: Shared & { label: LabelShown; actions: ReactNode }) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const having = data.champions.filter((champion) => labelsOf(champion).has(label.id))
  const picture = (champion: Champion) => (
    <>
      <Portrait champion={champion} attempt={attempt} lazy />
      <span>{champion.name}</span>
    </>
  )
  const without = data.champions
    .filter((champion) => !having.includes(champion))
    .map((champion) => ({ key: String(champion.id), name: champion.name, content: picture(champion) }))
  function change(champion: Champion, has: boolean) {
    onChange(champion, label, has)
    input.current?.focus()
  }
  return (
    <section className="panel flush opened" aria-labelledby="labels-opened">
      <header>
        <h2 id="labels-opened" ref={heading} tabIndex={-1}>
          {label.name}
        </h2>
        <span className="hint">{t('labels.count', { count: having.length })}</span>
        <span className="actions">{actions}</span>
      </header>
      <div className="body">
        <p className={label.meaning ? 'meaning' : 'meaning hint'}>{label.meaning || t('labels.noMeaning')}</p>
        <Adder
          label={t('labels.add.champion')}
          open={without}
          suggested={suggestChampions(label.id, data.champions).map(String)}
          onAdd={(key) => change(data.champions.find(({ id }) => String(id) === key)!, true)}
          input={input}
        />
        {having.length === 0 ? (
          <p className="hint">{t('labels.none')}</p>
        ) : (
          <ul className="champions" aria-label={t('labels.champions', { label: label.name })}>
            {having.map((champion) => (
              <li key={champion.id}>
                <button type="button" className="pick" onClick={() => onOpen('champion', String(champion.id))}>
                  {picture(champion)}
                </button>
                {champion.added.includes(label.id) && <ByHand />}
                {isTakeable(champion, label.id) && (
                  <button type="button" className="quiet away" aria-label={t('labels.take', { label: label.name, champion: champion.name })} onClick={() => change(champion, false)}>
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

/** spec: SCOUT-038.S4, SCOUT-038.S5, SCOUT-039.S1, SCOUT-040.S1 */
export function ChampionView({ champion, data, labels, attempt, heading, onOpen, onChange }: Shared & { champion: Champion }) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const has = labelsOf(champion)
  const shown = labels.filter(({ id }) => has.has(id))
  const taken = labels.filter(({ id }) => champion.removed.includes(id) && !has.has(id))
  const without = labels.filter(({ id }) => !has.has(id)).map(({ id, name }) => ({ key: id, name, content: <span>{name}</span> }))
  const names = new Map(labels.map(({ id, name }) => [id, name]))
  const alike = ONE_OF.flat().filter((id) => ONE_OF.some((group) => group.includes(id) && group.some((each) => has.has(each))))
  function change(id: string, gets: boolean) {
    onChange(champion, labels.find((each) => each.id === id)!, gets)
    input.current?.focus()
  }
  return (
    <section className="panel flush opened" aria-labelledby="labels-opened">
      <header>
        <Portrait champion={champion} attempt={attempt} />
        <h2 id="labels-opened" ref={heading} tabIndex={-1}>
          {champion.name}
        </h2>
      </header>
      <div className="body">
        {champion.source === null && <p>{t('labels.silent')}</p>}
        {shown.length > 0 && (
          <ul className="chips" aria-label={t('labels.of', { champion: champion.name })}>
            {shown.map((label) => (
              <li key={label.id} className="chip">
                <button type="button" className="pick" onClick={() => onOpen('label', label.id)}>
                  {label.name}
                </button>
                {champion.added.includes(label.id) && <ByHand />}
                {isTakeable(champion, label.id) && (
                  <button type="button" className="quiet away" aria-label={t('labels.take', { label: label.name, champion: champion.name })} onClick={() => change(label.id, false)}>
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <Adder
          label={t('labels.add.label')}
          open={without}
          suggested={suggestLabels(champion, data.champions, data.given, (id) => names.get(id)).filter((id) => !alike.includes(id))}
          onAdd={(id) => change(id, true)}
          input={input}
        />
        {taken.length > 0 && (
          <div className="taken">
            <h3>{t('labels.removed')}</h3>
            <ul className="chips">
              {taken.map((label) => (
                <li key={label.id} className="chip">
                  <s>{label.name}</s>
                  <button type="button" className="quiet" aria-label={t('labels.putBack', { label: label.name })} onClick={() => change(label.id, true)}>
                    {t('labels.putBack.short')}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
