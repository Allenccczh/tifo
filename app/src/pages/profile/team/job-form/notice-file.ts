import Taro from '@tarojs/taro'
import { authStore } from '@/stores/auth'

declare const wx: {
  getFileSystemManager(): { readFileSync(path: string): ArrayBuffer }
  request(opts: {
    url: string
    method: 'POST'
    timeout: number
    header: Record<string, string>
    data: ArrayBuffer | Record<string, string>
    success: (r: { statusCode: number; data: unknown }) => void
    fail: (err: { errMsg?: string }) => void
  }): { abort(): void }
}

function localPost<T>(
  port: 39997 | 39998,
  data: ArrayBuffer | Record<string, string>,
  register: (fn: () => void) => void,
) {
  const file = typeof data.byteLength === 'number'
  const pick = 'pick' in data && data.pick === 'notice'
  const stage = (pick ? 'Mac 选文件' : file ? '文件识别' : '智能分析') + '（端口' + port + '）'
  return new Promise<T>((resolve, reject) => {
    const task = wx.request({
      url: 'http://127.0.0.1:' + port + (pick ? '/pick' : file ? '/read' : '/analyze'),
      method: 'POST',
      data,
      timeout: file ? 60000 : 130000,
      header: {
        'content-type': file ? 'application/octet-stream' : 'application/json',
        'X-FindTeam-OCR': 'devtools',
      },
      success(r) {
        if (r.statusCode === 200 && r.data) return resolve(r.data as T)
        const hints: Record<number, string> = {
          403: '本机服务拒绝请求',
          413: '文件为空或超过10 MB',
          422: '请检查文件格式、页数和清晰度',
          429: '请求过多，请稍后再试',
        }
        reject(Error(stage + ' HTTP ' + r.statusCode + ' ' + (hints[r.statusCode] || '请检查本机服务')))
      },
      fail(e) {
        const msg = e.errMsg || ''
        const hint = /domain|合法域名/i.test(msg)
          ? '被域名校验拦截'
          : /timeout|timed.out/i.test(msg)
            ? '等待响应超时'
            : /refused/i.test(msg)
              ? '连接被拒绝，请启动对应本机服务'
              : '请求未完成，请查看调试器 Network 或从网页导入识别包'
        reject(Error(stage + hint))
      },
    })
    register(() => task.abort())
  })
}

export type Medium = '图片' | 'PDF'
export async function readNotice(
  type: Medium,
  status: (s: string) => void,
  register: (abort: () => void) => void,
  active: () => boolean,
  ai = false,
  mac = false,
  selected?: { tempFilePath: string; size: number },
) {
  const reader = process.env.TARO_APP_RECRUIT_READER
  const desktop =
    reader === 'desktop' &&
    (Taro.getDeviceInfo().platform === 'devtools' || Taro.getDeviceInfo().brand === 'devtools')
  if (!desktop && reader !== 'remote')
    throw Error('当前环境尚未接入文件识别，请粘贴公告文字或工具导出的 JSON。')
  if (mac && desktop) {
    status('请在 Mac 文件窗口选择 PDF 或图片，随后自动读取文字')
    const result = await localPost<{ source?: string; cancelled?: boolean }>(
      39998,
      { pick: 'notice' },
      register,
    )
    if (!active() || result.cancelled) return ''
    if (!result.source?.trim() || result.source.length > 20000) throw Error('未读到有效文字，请检查文件')
    return result.source
  }
  status('正在选择' + type)
  const file =
    selected ||
    (type === '图片'
      ? (await Taro.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['original'] })).tempFiles[0]
      : (await Taro.chooseMessageFile({ count: 1, type: 'file', extension: ['pdf'] })).tempFiles[0])
  if (!active()) return ''
  if (!file || file.size > 10485760) throw Error('请选择不超过 10 MB 的文件')
  const path = 'tempFilePath' in file ? file.tempFilePath : file.path
  status('正在确认读取文件')
  const answer = selected
    ? { confirm: true }
    : await Taro.showModal({
        title: '识别招募公告',
        content:
          (desktop ? '文件仅在这台 Mac 上识别。' : '文件将发送到找踢测试服识别。') +
          '请仅使用已授权、脱敏的 JPG、PNG 或 1–8 页 PDF。',
        confirmText: '开始识别',
      })
  if (!answer.confirm || !active()) return ''
  status('正在读取文件…')
  let source: unknown
  if (desktop) {
    let data: ArrayBuffer
    try {
      data = wx.getFileSystemManager().readFileSync(path)
      if (!data?.byteLength) throw Error()
    } catch {
      throw Error('微信未能读取临时文件，请重新选择或使用本机网页。')
    }
    if (!active()) return ''
    status('正在读取招募公告……')
    source = (await localPost<{ source: string }>(ai ? 39998 : 39997, data, register)).source
  } else {
    const token = authStore.getState().token
    if (!token || process.env.TARO_APP_SERVER_URL !== 'https://dev.cuji-dev.cloud')
      throw Error('请先登录测试服')
    status('正在测试服识别…')
    const task = Taro.uploadFile({
      url: process.env.TARO_APP_SERVER_API_PATH + '/jobs/notice-text',
      name: 'file',
      filePath: path,
      timeout: 60000,
      header: { Authorization: 'Bearer ' + token },
    })
    register(() => task.abort())
    const res = await task
    if (res.statusCode === 200) source = JSON.parse(res.data)?.data?.source
  }
  if (typeof source !== 'string' || !source.trim() || source.length > 20000)
    throw Error('无法读取，请检查文件格式、页数及清晰度，或粘贴文字。')
  return source
}

export function isSimulator() {
  const d = Taro.getDeviceInfo()
  return d.platform === 'devtools' || d.brand === 'devtools'
}
export async function analyzeNotice(source: string, register: (abort: () => void) => void) {
  if (process.env.TARO_APP_RECRUIT_READER !== 'desktop' || !isSimulator())
    throw Error('请在 Mac 模拟器或本机网页使用大模型')
  const result = await localPost<import('@/utils/notice-model').Analysis>(
    39998,
    { source, provider: 'deepseek' },
    register,
  )
  if (result.error) throw Error(result.error)
  return result
}
