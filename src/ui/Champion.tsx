import { useState } from 'react'
import { initials } from '../core/rules'
import type { Champion as Data } from '../core/types'

interface Props {
  champion: Data
  /** A missing picture is asked for again when this changes. */
  attempt: string
  /** Set for an own champion: opens its page (STAT-015). */
  onOpen?(champion: Data): void
}

/** The small picture alone. Without a stored one the initials take its place. spec: NFR-OFFL-001.S2 */
export function Portrait({ champion, attempt, lazy = false }: Pick<Props, 'champion' | 'attempt'> & { lazy?: boolean }) {
  const [failed, setFailed] = useState<string>()
  return failed === attempt ? (
    <span className="portrait" aria-hidden="true">
      {initials(champion.name)}
    </span>
  ) : (
    <img className="portrait" src={`/portrait/${champion.id}`} alt="" loading={lazy ? 'lazy' : undefined} onError={() => setFailed(attempt)} />
  )
}

/** Picture and name. */
export function Champion({ champion, attempt, onOpen }: Props) {
  const content = (
    <>
      <Portrait champion={champion} attempt={attempt} />
      <span>{champion.name}</span>
    </>
  )
  return onOpen ? (
    <button className="champion" type="button" title={champion.name} onClick={() => onOpen(champion)}>
      {content}
    </button>
  ) : (
    <span className="champion" title={champion.name}>
      {content}
    </span>
  )
}

/** The large picture. Without it the ground stays plain. spec: STAT-021 */
export function Artwork({ champion, attempt }: Pick<Props, 'champion' | 'attempt'>) {
  const [failed, setFailed] = useState<string>()
  if (failed === attempt) return null
  return <img className="artwork" src={`/artwork/${champion.id}`} alt="" onError={() => setFailed(attempt)} />
}
