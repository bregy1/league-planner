import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { logError } from './log'

export interface Cipher {
  isAvailable(): boolean
  encrypt(text: string): Buffer
  decrypt(data: Buffer): string
}

export interface KeyStore {
  load(): string | null
  /** False when the key could not be stored. It is never stored without encryption. */
  save(key: string): boolean
  /** False when something of it is still there. */
  remove(): boolean
}

/** spec: NFR-SEC-001 — a file of its own, so the key never gets into the data file or an export. */
export function createKeyStore(file: string, cipher: Cipher): KeyStore {
  return {
    load() {
      if (!existsSync(file)) return null
      try {
        return cipher.decrypt(readFileSync(file)) || null
      } catch (error) {
        logError('key', error)
        return null
      }
    },
    save(key) {
      if (!cipher.isAvailable()) return false
      try {
        writeFileSync(`${file}.new`, cipher.encrypt(key))
        renameSync(`${file}.new`, file)
        return true
      } catch (error) {
        logError('key', error)
        return false
      }
    },
    remove() {
      try {
        for (const each of [`${file}.new`, file]) rmSync(each, { force: true })
        return true
      } catch (error) {
        logError('key', error)
        return false
      }
    },
  }
}
