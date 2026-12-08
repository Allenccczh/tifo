import axios from 'axios'
import { useAuthStore } from '@/stores/auth'

// We need to test the interceptor behavior, so let's test the store integration
// and the request module's exported instance behavior

vi.mock('axios', () => {
  const instance = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    interceptors: {
      request: { use: vi.fn() },
      response: { use: vi.fn() },
    },
    defaults: { baseURL: '' },
  }
  return {
    default: { create: vi.fn(() => instance) },
    __esModule: true,
  }
})

describe('request module', () => {
  beforeEach(() => {
    vi.resetModules()
    useAuthStore.getState().logout()
  })

  it('creates an axios instance', async () => {
    await import('@/services/request')
    expect(axios.create).toHaveBeenCalled()
  })

  it('configures baseURL to /api/v1 so prod requests are not sent to the site root (issue #138)', async () => {
    await import('@/services/request')
    expect(axios.create).toHaveBeenCalledWith(
      expect.objectContaining({ baseURL: '/api/v1' }),
    )
  })

  it('registers request and response interceptors', async () => {
    const mod = await import('@/services/request')
    const instance = mod.default
    expect(instance.interceptors.request.use).toHaveBeenCalled()
    expect(instance.interceptors.response.use).toHaveBeenCalled()
  })

  const loadErrorHandler = async () => {
    const mod = await import('@/services/request')
    const use = vi.mocked(mod.default.interceptors.response.use)
    // Index instead of .at(-1): tsconfig targets ES2020, which has no Array.at.
    const calls = use.mock.calls
    return calls[calls.length - 1]![1] as (error: unknown) => Promise<never>
  }

  it('surfaces the server message so the operator sees why login failed (#149)', async () => {
    const onError = await loadErrorHandler()

    await expect(
      onError({
        message: 'Request failed with status code 403',
        response: { status: 403, data: { message: '账号已被停用，请联系客服' } },
      }),
    ).rejects.toMatchObject({ message: '账号已被停用，请联系客服' })
  })

  it('keeps the axios message when the server sends none', async () => {
    const onError = await loadErrorHandler()

    await expect(onError({ message: 'Network Error' })).rejects.toMatchObject({
      message: 'Network Error',
    })
  })
})
