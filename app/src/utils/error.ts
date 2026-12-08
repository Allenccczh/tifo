/**
 * 从未知异常中提取展示用错误文案。
 * 复刻各处 `e?.message || fallback` 的语义：仅当 error 带有非空 string message 时返回它，
 * 否则返回 fallback。请求层抛出的始终是带非空 message 的 Error，故与原 `||`/`??` 写法行为一致。
 */
export function getErrorMessage(error: unknown, fallback = '操作失败'): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return fallback
}
