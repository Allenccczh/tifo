/* eslint-disable @typescript-eslint/no-var-requires */
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')

const APP_DIR = path.resolve(__dirname, '..')
const VERSION_FILE = path.resolve(APP_DIR, '..', 'version.json')

function readVersion() {
  const version = JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8')).version
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Invalid product version: ${version}`)
  return version
}

function incrementPatch(version) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Invalid product version: ${version}`)
  const parts = version.split('.').map(Number)
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`
}

function persistVersion(version) {
  fs.writeFileSync(VERSION_FILE, `${JSON.stringify({ version }, null, 2)}\n`, 'utf8')
}

function run(command, args, env) {
  const result = spawnSync(command, args, {
    cwd: APP_DIR,
    env,
    stdio: 'inherit',
    shell: command === 'npm.cmd',
  })
  if (result.error) throw result.error
  return result.status ?? 1
}

function main() {
  const nextVersion = incrementPatch(readVersion())
  const env = { ...process.env, TIFO_PRODUCT_VERSION: nextVersion, CI_DESC: nextVersion }
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'

  if (run(npm, ['run', 'build:weapp:production'], env) !== 0) process.exit(1)
  if (run(process.execPath, ['scripts/upload.js', 'upload'], env) !== 0) process.exit(1)

  persistVersion(nextVersion)
  console.log(`[product-version] persisted ${nextVersion}`)
}

if (require.main === module) main()

module.exports = { incrementPatch, persistVersion, readVersion }
