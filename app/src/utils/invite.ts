import { getErrorMessage } from './error'

/**
 * 将「邀请球员加入球队」接口的错误转换为友好中文提示。
 * 服务端对重复邀请 / 已是成员返回英文 `Already member or invited`，
 * 这里统一翻译为可读文案，其余错误沿用请求层已翻译过的 message。
 */
export function resolveInviteError(error: unknown): string {
  const message = getErrorMessage(error, '邀请失败')
  if (message === 'Already member or invited') return '该球员已是成员或已被邀请'
  return message
}
