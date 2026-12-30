import type { ReactNode } from 'react'
import type { Champion } from '../../core/types'
import { Artwork } from '../Champion'
import type { Look } from './words'

interface Props {
  look: Look | 'plain'
  about: string
  title: ReactNode
  face: Champion | null
  attempt: string
  children: ReactNode
}

/** One sentence that can be read from afar, and why. */
export function Card({ look, about, title, face, attempt, children }: Props) {
  return (
    <section className={`an-plan ${look}`}>
      {face && <Artwork key={face.id} champion={face} attempt={attempt} />}
      <div>
        <small>{about}</small>
        <h2>{title}</h2>
        {children}
      </div>
    </section>
  )
}
