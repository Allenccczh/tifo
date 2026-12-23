import { afterEach, expect, it, vi } from 'vitest'
import Taro from '@tarojs/taro'
import { readNotice } from './notice-file'
vi.mock('@tarojs/taro', () => ({
  default: { getDeviceInfo: vi.fn(), request: vi.fn(), chooseMedia: vi.fn(), uploadFile: vi.fn() },
}))
afterEach(() => {
  vi.unstubAllEnvs()
})
it('never connects a phone to the Mac-only reader', async () => {
  vi.stubEnv('TARO_APP_RECRUIT_READER', 'desktop')
  vi.mocked(Taro.getDeviceInfo).mockReturnValue({ platform: 'ios' } as any)
  await expect(readNotice('图片', vi.fn(), vi.fn(), () => true)).rejects.toThrow('尚未接入')
  expect(Taro.request).not.toHaveBeenCalled()
  expect(Taro.uploadFile).not.toHaveBeenCalled()
})
