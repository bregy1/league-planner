import { useState } from 'react'
import { initials } from '../core/rules'
import type { Champion as Data } from '../core/types'

interface Props {
  champion: Data
  /** A missing picture is asked for again when this changes. */
  attempt: string
}

/** Picture and name. Without a stored picture its initials take the place. spec: NFR-OFFL-001.S2 */
export function Champion({ champion, attempt }: Props) {
  const [failed, setFailed] = useState<string>()
  return (
    <span className="champion" title={champion.name}>
      {failed === attempt ? (
        <span className="portrait" aria-hidden="true">
          {initials(champion.name)}
        </span>
      ) : (
        <img className="portrait" src={`/champion/${champion.id}.png`} alt="" onError={() => setFailed(attempt)} />
      )}
      <span>{champion.name}</span>
    </span>
  )
}
