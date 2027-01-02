// Which prompt the own AI gets for what it is asked about. spec: ASK-017
import { promptInUse, type PromptInUse, type PromptKind } from '../core/prompts'
import type { Store } from '../data/store'

/** The newest one that is known, or the own draft of this PC. */
export const promptOf = async (store: Pick<Store, 'feedback'>, kind: PromptKind): Promise<PromptInUse> => promptInUse(kind, await store.feedback.prompt(kind))
