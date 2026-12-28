import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const NAME = 'ltp-run-'
const DAY = 24 * 60 * 60 * 1000

function remove(folder: string) {
  try {
    // An app that has just been closed may hold its files for a moment.
    rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
  } catch (error) {
    console.warn(`Test data was left in ${folder}`, error)
  }
}

/** Every run keeps its data in one folder and deletes it at the end. One run leaves several hundred megabytes. */
export default function setup() {
  const base = tmpdir()
  // From runs that were stopped halfway.
  for (const name of readdirSync(base)) {
    if (name.startsWith(NAME) && Date.now() - statSync(join(base, name)).mtimeMs > DAY) remove(join(base, name))
  }
  const folder = mkdtempSync(join(base, NAME))
  process.env.TEMP = process.env.TMP = folder
  return () => remove(folder)
}
