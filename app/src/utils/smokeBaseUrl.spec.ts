import { describe, expect, it } from 'vitest'
import { assertLocalSmokeTarget } from '../../smoke/helpers/base-url'

describe('assertLocalSmokeTarget', () => {
  it.each([
    'http://localhost:10086/',
    'https://LOCALHOST/',
    'http://127.0.0.1:10086/',
    'http://[::1]:10086/',
  ])('accepts loopback target %s', (url) => {
    expect(() => assertLocalSmokeTarget(url)).not.toThrow()
  })

  it.each([
    'https://cuji-dev.cloud/',
    'http://0.0.0.0:10086/',
    'file://localhost/tmp',
    'not a URL',
  ])('rejects unsafe target %s', (url) => {
    expect(() => assertLocalSmokeTarget(url)).toThrow()
  })
})
