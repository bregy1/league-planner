import { createContext } from 'react'
import type { Topic } from '../../core/maths'

/** Opens the page "Docs" at this topic, from wherever the button is. What is open in tabs stays. spec: GAME-013.S3 */
export const OpensMaths = createContext<(topic: Topic) => void>(() => {})
