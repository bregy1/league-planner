import type { Champion } from '../../core/types'
import { Portrait } from '../Champion'

/** A picture without a visible name. Its name shows when it is pointed at, and is read out. */
export function Face({ champion, attempt }: { champion: Champion; attempt: string }) {
  return (
    <span className="face" title={champion.name}>
      <Portrait champion={champion} attempt={attempt} />
      <span className="said">{champion.name}</span>
    </span>
  )
}
