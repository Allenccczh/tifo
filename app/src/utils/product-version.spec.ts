import { describe, expect, it } from 'vitest'
import { incrementPatch } from '../../scripts/upload-production'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

describe('product version upload helper', () => {
  it('increments only the patch segment', () => {
    expect(incrementPatch('2.0.1')).toBe('2.0.2')
    expect(incrementPatch('2.4.9')).toBe('2.4.10')
  })

  it('generates server build metadata without a product version file', () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'tifo-version-'))
    try {
      const script = path.join(directory, 'generate-version.js')
      const output = path.join(directory, 'version.ts')
      copyFileSync(path.resolve('../scripts/generate-version.js'), script)
      execFileSync(process.execPath, [script, output])
      const metadata = readFileSync(output, 'utf8')
      expect(metadata).toContain('export const APP_VERSION')
      expect(metadata).not.toContain('PRODUCT_VERSION')
      execFileSync(process.execPath, [script, output, '--product-version'], {
        env: { ...process.env, TIFO_PRODUCT_VERSION: '2.0.2' },
      })
      expect(readFileSync(output, 'utf8')).toContain('export const PRODUCT_VERSION = "2.0.2"')
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
