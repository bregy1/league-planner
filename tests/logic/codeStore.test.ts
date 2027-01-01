import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { makeCode, type Access } from '../../src/core/activation'
import { createCodeStore } from '../../src/main/codeStore'
import type { Cipher } from '../../src/main/keyStore'
import { closeLog, openLog, reportText } from '../../src/main/log'

/** Invented. */
const ACCESS: Access = { host: 'ep-quiet-meadow-00000000.eu-central-1.aws.neon.tech', database: 'planner', login: 'friend_abcdefgh', password: 'not-a-real-password-0123456789' }
const CODE = makeCode(ACCESS)
/** Turns every letter into another one, so that the plain text stands nowhere. */
const turned = (data: Buffer) => Buffer.from(data.map((byte) => byte ^ 0x5a))
const cipher = (isAvailable = true): Cipher => ({ isAvailable: () => isAvailable, encrypt: (text) => turned(Buffer.from(text)), decrypt: (data) => turned(data).toString() })

let folder: string
let file: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ltp-code-'))
  file = join(folder, 'activation.bin')
})
afterEach(() => {
  closeLog()
  vi.restoreAllMocks()
})

it('@spec TEAM-001.S4 a code is kept encrypted, shows its end only, and can be replaced and removed', () => {
  const codes = createCodeStore(file, cipher())
  expect([codes.access(), codes.end()]).toEqual([null, null])
  // As it comes out of a chat.
  expect(codes.save(` ${CODE.slice(0, 50)}\n${CODE.slice(50)} `)).toBe(true)
  const kept = readFileSync(file).toString('latin1')
  for (const part of [CODE, CODE.slice(20, 60), ACCESS.password, ACCESS.host]) expect(kept).not.toContain(part)
  // After a restart.
  const again = createCodeStore(file, cipher())
  expect(again.access()).toEqual(ACCESS)
  expect(again.end()).toBe(CODE.slice(-4))

  const other = makeCode({ ...ACCESS, login: 'friend_hgfedcba' })
  expect(again.save(other)).toBe(true)
  expect(again.access()?.login).toBe('friend_hgfedcba')
  expect(again.remove()).toBe(true)
  expect([again.access(), again.end(), existsSync(file)]).toEqual([null, null, false])
})

it('@spec TEAM-001.S4 without the encryption of Windows nothing is kept', () => {
  expect(createCodeStore(file, cipher(false)).save(CODE)).toBe(false)
  expect(readdirSync(folder)).toEqual([])
})

it('@spec TEAM-001.S4 what goes wrong with a code never puts it into the log or the text for an AI', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const log = join(folder, 'planner.log')
  openLog(log, '1.2.3', 'win32')
  // Cut off, no code any more, and refused with the code in the message.
  createCodeStore(file, cipher()).save(CODE.slice(0, -9))
  expect(createCodeStore(file, cipher()).access()).toBeNull()
  const refusing: Cipher = { ...cipher(), decrypt: () => { throw new Error(`cannot read ${CODE} of ${ACCESS.login}`) } }
  writeFileSync(file, 'x')
  expect(createCodeStore(file, refusing).access()).toBeNull()
  for (const text of [readFileSync(log, 'utf8'), reportText(null)]) {
    expect(text).toContain('sharing  unexpected')
    for (const part of ['LTP1', CODE.slice(10, 30), ACCESS.login, ACCESS.password, 'neon']) expect(text).not.toContain(part)
  }
})
