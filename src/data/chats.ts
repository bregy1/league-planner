// The chats with the own AI. They are in no exchange with the shared database. spec: ASK-012
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { aiChat, aiMessage } from './schema'

type Db = ReturnType<typeof drizzle>

/** Rows as they lie there. `about` and `subject` are JSON. */
export type StoredChat = typeof aiChat.$inferSelect
export type StoredMessage = typeof aiMessage.$inferSelect
export interface WholeChat {
  chat: StoredChat
  messages: StoredMessage[]
}

export interface ChatStore {
  /** The one asked last first. `title`: the first question. */
  list(): Promise<(Omit<StoredChat, 'text'> & { title: string })[]>
  get(id: string): Promise<WholeChat | null>
  /** The one with this message. */
  ofMessage(id: string): Promise<WholeChat | null>
  /** A new one, or one that was deleted. */
  add(whole: WholeChat): Promise<void>
  /** Of one chat, all or none. False: the chat is not there any more. */
  addMessages(messages: StoredMessage[]): Promise<boolean>
  /** All from this number on. */
  removeFrom(chatId: string, number: number): Promise<void>
  /** Returns what it was, to bring it back. */
  remove(id: string): Promise<WholeChat | null>
}

/** `write` runs a change that touches no games of Riot. */
export function createChatStore(db: Db, write: (change: () => void) => void): ChatStore {
  function whole(id: string): WholeChat | null {
    const chat = db.select().from(aiChat).where(eq(aiChat.id, id)).get()
    return chat ? { chat, messages: db.select().from(aiMessage).where(eq(aiMessage.chatId, id)).orderBy(asc(aiMessage.number)).all() } : null
  }

  return {
    async list() {
      const { id, updatedAt, createdAt, askedAt, about, subject, prompt } = aiChat
      return db
        .select({ id, updatedAt, createdAt, askedAt, about, subject, prompt, title: aiMessage.text })
        .from(aiChat)
        .innerJoin(aiMessage, sql`${aiMessage.chatId} = ${aiChat.id} and ${aiMessage.number} = 1`)
        .orderBy(desc(askedAt), desc(sql`${aiChat}.rowid`))
        .all()
    },

    async get(id) {
      return whole(id)
    },

    async ofMessage(id) {
      const found = db.select({ chatId: aiMessage.chatId }).from(aiMessage).where(eq(aiMessage.id, id)).get()
      return found ? whole(found.chatId) : null
    },

    async add({ chat, messages }) {
      write(() =>
        db.transaction((tx) => {
          tx.insert(aiChat).values(chat).run()
          for (const message of messages) tx.insert(aiMessage).values(message).run()
        }),
      )
    },

    async addMessages(messages) {
      if (!messages.every(({ chatId }) => whole(chatId))) return false
      write(() =>
        db.transaction((tx) => {
          for (const message of messages) {
            tx.insert(aiMessage).values(message).run()
            if (message.whose === 'player') tx.update(aiChat).set({ askedAt: message.createdAt, updatedAt: message.createdAt }).where(eq(aiChat.id, message.chatId)).run()
          }
        }),
      )
      return true
    },

    async removeFrom(chatId, number) {
      write(() => void db.delete(aiMessage).where(and(eq(aiMessage.chatId, chatId), gte(aiMessage.number, number))).run())
    },

    async remove(id) {
      const found = whole(id)
      if (!found) return null
      write(() =>
        db.transaction((tx) => {
          tx.delete(aiMessage).where(eq(aiMessage.chatId, id)).run()
          tx.delete(aiChat).where(eq(aiChat.id, id)).run()
        }),
      )
      return found
    },
  }
}
