import { afterEach, describe, expect, it, vi } from 'vitest'
import pkg from '../package.json'

const DEV_PAGES = ['dev/dev', 'dev/brand/brand', 'dev/nutui/nutui', 'dev/devinfo/devinfo']

type AppConfig = {
  pages: string[]
  subPackages: { root: string; pages: string[] }[]
}

async function loadAppConfig(nodeEnv: string): Promise<AppConfig> {
  vi.stubEnv('NODE_ENV', nodeEnv)
  vi.resetModules()
  vi.stubGlobal('defineAppConfig', (config: AppConfig) => config)
  return (await import('./app.config')).default as unknown as AppConfig
}

function commonPages(config: AppConfig) {
  return config.subPackages.find((p) => p.root === 'pages/common')?.pages ?? []
}

describe('app.config', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('registers the dev pages in a development build', async () => {
    const pages = commonPages(await loadAppConfig('development'))
    expect(pages).toEqual(expect.arrayContaining(DEV_PAGES))
  })

  // Fail-closed: config/index.ts treats every value except exact `development`
  // as a production-shaped build, so unknown envs must omit the dev routes too.
  it.each(['production', 'staging', 'test', ''])('omits the dev pages when NODE_ENV is %o', async (nodeEnv) => {
    const config = await loadAppConfig(nodeEnv)
    const registered = [...config.pages, ...config.subPackages.flatMap((p) => p.pages)]
    expect(registered.some((page) => page.startsWith('dev/'))).toBe(false)
    expect(commonPages(config).length).toBeGreaterThan(0)
  })
})

// The dev-tools gate reads NODE_ENV, and the Taro CLI only *defaults* it
// (`process.env.NODE_ENV || ...`), so an inherited value such as `staging`
// would otherwise re-enable dev tools in a release artifact.
describe('build scripts pin NODE_ENV', () => {
  const scripts = pkg.scripts as Record<string, string>

  it.each(['build', 'build:weapp', 'build:h5'])('%s builds as production', (name) => {
    expect(scripts[name]).toContain('NODE_ENV=production')
  })

  it.each(['dev:weapp', 'dev:h5'])('%s builds as development', (name) => {
    expect(scripts[name]).toContain('NODE_ENV=development')
  })
})
