// The released app that draws the showcase, in a folder of its own for each version. Nothing of yours is touched:
// it gets a home folder of its own too.
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

export const VERSION = '0.1.0'
export const run = promisify(execFile)
export const site = fileURLToPath(new URL('../', import.meta.url))
/** The app's repository, for its sample apps. */
export const repository = process.env.STORELIT_REPO ?? join(site, '../storelit')
export const samples = join(repository, 'fixtures/samples')
export const work = join(site, `studio/out/showcase-${VERSION}`)
const bin = join(work, 'app/node_modules/.bin/storelit')

export async function install() {
  mkdirSync(work, { recursive: true })
  if (existsSync(bin)) return
  const url = `https://github.com/storelit/storelit/releases/download/v${VERSION}/storelit-${VERSION}.tgz`
  await run('npm', ['install', '--no-fund', '--no-audit', '--prefix', join(work, 'app'), '--allow-remote=root', url])
}

/** Runs the app's commands with their projects in that home folder. */
export const inHome = (home) => {
  mkdirSync(home, { recursive: true })
  return async (...a) => (await run(bin, a, { env: { ...process.env, HOME: home }, maxBuffer: 1 << 26 })).stdout
}
