import { beforeEach, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  manager: { onCheckForUpdate: vi.fn(), onUpdateReady: vi.fn(), onUpdateFailed: vi.fn(), applyUpdate: vi.fn() },
  showModal: vi.fn(),
}))
vi.mock('@tarojs/taro', () => ({ default: { getUpdateManager: () => mocks.manager, showModal: mocks.showModal } }))

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.stubEnv('TARO_ENV', 'weapp')
  mocks.showModal.mockResolvedValue({ confirm: true })
})

it('registers once and updates only after download and confirmation', async () => {
  const { registerAppUpdate } = await import('./app-update')
  registerAppUpdate()
  registerAppUpdate()
  expect(mocks.manager.onUpdateReady).toHaveBeenCalledOnce()
  expect(mocks.showModal).not.toHaveBeenCalled()
  const ready = mocks.manager.onUpdateReady.mock.calls[0][0]
  ready()
  ready()
  expect(mocks.showModal).toHaveBeenCalledOnce()
  expect(mocks.showModal).toHaveBeenCalledWith(expect.objectContaining({ showCancel: false, confirmText: '立即更新' }))
  await vi.waitFor(() => expect(mocks.manager.applyUpdate).toHaveBeenCalledOnce())
})

it('reports download failure without applying the update', async () => {
  const { registerAppUpdate } = await import('./app-update')
  registerAppUpdate()
  mocks.manager.onUpdateFailed.mock.calls[0][0]()
  expect(mocks.showModal).toHaveBeenCalledWith(expect.objectContaining({ title: '更新失败' }))
  expect(mocks.manager.applyUpdate).not.toHaveBeenCalled()
})

it('does not register mini-program APIs in H5', async () => {
  vi.stubEnv('TARO_ENV', 'h5')
  const { registerAppUpdate } = await import('./app-update')
  registerAppUpdate()
  expect(mocks.manager.onUpdateReady).not.toHaveBeenCalled()
})
