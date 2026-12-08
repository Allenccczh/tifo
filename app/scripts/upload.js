/* eslint-disable @typescript-eslint/no-var-requires */
const path = require('path')
// Node 22+ exposes a Web Storage `localStorage` that miniprogram-ci tries to use
// via `.getItem(...)`. Its shape isn't compatible with what the lib expects, so
// `r.getItem is not a function` is thrown — including inside the worker the lib
// forks via child_process. Strip it locally AND propagate the strip into every
// child via NODE_OPTIONS=--require=<absolute path to preload>.
try { delete globalThis.localStorage } catch { /* ignore */ }
const PRELOAD = path.resolve(__dirname, 'no-localstorage.cjs')
process.env.NODE_OPTIONS = [
  `--require=${PRELOAD}`,
  process.env.NODE_OPTIONS,
].filter(Boolean).join(' ')

const ci = require('miniprogram-ci')
const pkg = require('../package.json')

// 小程序 appid 取自构建产物，上传密钥按 appid 命名：conf/private.<appid>.key
const APPID = require('../dist/project.config.json').appid
const PROJECT_PATH = path.resolve(__dirname, '../dist')
const PRIVATE_KEY_PATH = path.resolve(
  __dirname,
  `../../conf/private.${APPID}.key`,
)

async function main() {
  const args = process.argv.slice(2)
  const mode = args[0] === 'preview' ? 'preview' : 'upload'
  const version = process.env.CI_VERSION || pkg.version
  const desc =
    process.env.CI_DESC || `ci ${mode} ${new Date().toISOString()}`
  const robot = Number(process.env.CI_ROBOT || 1)

  const project = new ci.Project({
    appid: APPID,
    type: 'miniProgram',
    projectPath: PROJECT_PATH,
    privateKeyPath: PRIVATE_KEY_PATH,
    ignores: ['node_modules/**/*'],
  })

  const setting = {
    es6: true,
    es7: true,
    minify: true,
    autoPrefixWXSS: true,
    minifyJS: true,
    minifyWXML: true,
    minifyWXSS: true,
  }

  if (mode === 'preview') {
    const qrPath = path.resolve(__dirname, '../preview-qr.png')
    const result = await ci.preview({
      project,
      desc,
      setting,
      robot,
      qrcodeFormat: 'image',
      qrcodeOutputDest: qrPath,
    })
    console.log('[preview] qrcode ->', qrPath)
    console.log(result)
    return
  }

  const result = await ci.upload({
    project,
    version,
    desc,
    setting,
    robot,
  })
  console.log(`[upload] version=${version} robot=${robot}`)
  console.log(result)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
