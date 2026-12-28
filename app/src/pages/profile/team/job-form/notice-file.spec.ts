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

it('sends original bytes to the AI reader and distinguishes a rejected connection', async () => {
  vi.stubEnv('TARO_APP_RECRUIT_READER', 'desktop')
  vi.mocked(Taro.getDeviceInfo).mockReturnValue({ platform: 'devtools' } as any)
  vi.mocked(Taro.chooseMedia).mockResolvedValue({ tempFiles: [{ tempFilePath: 'fixture', size: 4 }] } as any)
  Object.assign(Taro, { showModal: async () => ({ confirm: true }) })
  const data = new ArrayBuffer(4)
  const request = vi
    .fn()
    .mockImplementationOnce((o) => o.success({ statusCode: 200, data: { source: '公告' } }))
    .mockImplementationOnce((o) => o.fail({ errMsg: 'ERR_CONNECTION_REFUSED' }))
  vi.stubGlobal('wx', { request, getFileSystemManager: () => ({ readFileSync: () => data }) })
  try {
    const read = () => readNotice('图片', vi.fn(), vi.fn(), () => true, true)
    await expect(read()).resolves.toBe('公告')
    expect(request.mock.calls[0][0].url).toBe('http://127.0.0.1:39998/read')
    expect(request.mock.calls[0][0].data).toBe(data)
    await expect(read()).rejects.toThrow('连接被拒绝')
  } finally {
    vi.unstubAllGlobals()
  }
})
it('maps model timeout without retrying the paid request', async () => {
  vi.stubEnv('TARO_APP_RECRUIT_READER', 'desktop')
  vi.mocked(Taro.getDeviceInfo).mockReturnValue({ platform: 'devtools' } as any)
  const request = vi.fn((o) => o.fail({ errMsg: 'request:fail timeout' }))
  vi.stubGlobal('wx', { request })
  try {
    const { analyzeNotice } = await import('./notice-file')
    await expect(analyzeNotice('模拟公告', vi.fn())).rejects.toThrow('超时')
    expect(request).toHaveBeenCalledTimes(1)
  } finally {
    vi.unstubAllGlobals()
  }
})
