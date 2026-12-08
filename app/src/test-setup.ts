import { vi } from 'vitest'

// Mock @tarojs/taro
vi.mock('@tarojs/taro', () => ({
  default: {
    navigateTo: vi.fn(),
    redirectTo: vi.fn(),
    reLaunch: vi.fn(),
    switchTab: vi.fn(),
    showToast: vi.fn(),
    showLoading: vi.fn(),
    hideLoading: vi.fn(),
    showModal: vi.fn(),
    login: vi.fn(),
    request: vi.fn(),
    uploadFile: vi.fn(),
    setStorageSync: vi.fn(),
    getStorageSync: vi.fn(),
    removeStorageSync: vi.fn(),
    getEnv: vi.fn(() => 'WEB'),
    ENV_TYPE: { WEB: 'WEB', WEAPP: 'WEAPP' },
  },
  useLoad: vi.fn((cb) => cb?.()),
  useLaunch: vi.fn((cb) => cb?.()),
  useDidShow: vi.fn((cb) => cb?.()),
}))

// Mock @tarojs/components to render simple HTML elements
vi.mock('@tarojs/components', () => ({
  View: 'div',
  Text: 'span',
  Input: 'input',
  Button: 'button',
  Image: 'img',
  Canvas: 'canvas',
  ScrollView: 'div',
}))
