import Taro from '@tarojs/taro'

/**
 * 包裹「showLoading → 执行 → hideLoading」的加载生命周期。
 * 仅负责 loading 的显示/隐藏（成功与失败都会 hideLoading），错误原样抛出，
 * 由调用方保留各自的成功 toast、后续动作与错误文案，以严格保持原有行为与顺序。
 */
export async function executeWithLoading<T>(title: string, action: () => Promise<T>): Promise<T> {
  Taro.showLoading({ title })
  try {
    const result = await action()
    Taro.hideLoading()
    return result
  } catch (e) {
    Taro.hideLoading()
    throw e
  }
}

/**
 * 包裹「showModal 确认 → 取消则返回 → 执行」。
 * 不吞错、不加 toast，仅复用确认守卫；showModal 与 action 的错误原样向上抛出。
 */
export async function confirmAndExecute(
  options: Parameters<typeof Taro.showModal>[0],
  action: () => Promise<void> | void,
): Promise<void> {
  const { confirm } = await Taro.showModal(options)
  if (!confirm) return
  await action()
}
