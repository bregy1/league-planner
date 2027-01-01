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
  expect(codes.load()).toBeNull()
  // As it comes out of a chat.
  expect(codes.save(` ${CODE.slice(0, 50)}\n${CODE.slice(50)} `, 'Pico', 5)).toBe(true)
  const kept = readFileSync(file).toString('latin1')
  for (const part of [CODE, CODE.slice(20, 60), ACCESS.password, ACCESS.host, 'Pico']) expect(kept).not.toContain(part)
  // After a restart. Nothing that is read holds the whole code.
  const again = createCodeStore(file, cipher())
  expect(again.load()).toEqual({ access: ACCESS, end: CODE.slice(-4), name: 'Pico', since: 5, blocked: false })

  const other = makeCode({ ...ACCESS, login: 'friend_hgfedcba' })
  expect(again.save(other, 'Pico', 6)).toBe(true)
  expect(again.load()).toMatchObject({ access: { login: 'friend_hgfedcba' }, since: 6 })
  expect(again.remove()).toBe(true)
  expect([again.load(), existsSync(file)]).toEqual([null, false])
})

it('@spec TEAM-001.S5 that a code was blocked is still known after a restart, and gone with the next one', () => {
  createCodeStore(file, cipher()).save(CODE, 'Pico', 5)
  createCodeStore(file, cipher()).setBlocked(true)
  const again = createCodeStore(file, cipher())
  expect(again.load()).toMatchObject({ blocked: true, since: 5, access: ACCESS })
  again.save(makeCode({ ...ACCESS, login: 'friend_hgfedcba' }), 'Pico', 6)
  expect(again.load()).toMatchObject({ blocked: false })
  // Without a code there is nothing to note.
  again.remove()
  again.setBlocked(true)
  expect(existsSync(file)).toBe(false)
})

it('@spec TEAM-001.S4 without the encryption of Windows nothing is kept', () => {
  expect(createCodeStore(file, cipher(false)).save(CODE, 'Pico', 5)).toBe(false)
  expect(readdirSync(folder)).toEqual([])
})

it('@spec TEAM-001.S4 what goes wrong with a code never puts it into the log or the text for an AI', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const log = join(folder, 'planner.log')
  openLog(log, '1.2.3', 'win32')
  // Cut off, no record at all, and refused with the code in the message.
  createCodeStore(file, cipher()).save(CODE.slice(0, -9), 'Pico', 5)
  expect(createCodeStore(file, cipher()).load()).toBeNull()
  writeFileSync(file, turned(Buffer.from(CODE)))
  expect(createCodeStore(file, cipher()).load()).toBeNull()
  const refusing: Cipher = { ...cipher(), decrypt: () => { throw new Error(`cannot read ${CODE} of ${ACCESS.login}`) } }
  expect(createCodeStore(file, refusing).load()).toBeNull()
  for (const text of [readFileSync(log, 'utf8'), reportText(null)]) {
    expect(text).toContain('shared  unexpected')
    for (const part of ['LTP1', CODE.slice(10, 30), ACCESS.login, ACCESS.password, 'neon']) expect(text).not.toContain(part)
  }
})
