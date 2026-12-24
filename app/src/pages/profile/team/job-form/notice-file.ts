import Taro from '@tarojs/taro'
import { authStore } from '@/stores/auth'

export type Medium = '图片' | 'PDF'
export async function readNotice(
  type: Medium,
  status: (s: string) => void,
  register: (abort: () => void) => void,
  active: () => boolean,
  ai = false,
) {
  const reader = process.env.TARO_APP_RECRUIT_READER
  const desktop =
    reader === 'desktop' &&
    (Taro.getDeviceInfo().platform === 'devtools' || Taro.getDeviceInfo().brand === 'devtools')
  if (!desktop && reader !== 'remote')
    throw Error('当前环境尚未接入文件识别，请粘贴公告文字或工具导出的 JSON。')
  status('正在选择' + type)
  const file =
    type === '图片'
      ? (await Taro.chooseMedia({ count: 1, mediaType: ['image'], sizeType: ['original'] })).tempFiles[0]
      : (await Taro.chooseMessageFile({ count: 1, type: 'file', extension: ['pdf'] })).tempFiles[0]
  if (!active()) return ''
  if (!file || file.size > 10485760) throw Error('请选择不超过 10 MB 的文件')
  const path = 'tempFilePath' in file ? file.tempFilePath : file.path
  const answer = await Taro.showModal({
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
    const data = await new Promise<ArrayBuffer>((resolve, reject) =>
      Taro.getFileSystemManager().readFile({
        filePath: path,
        success: (r) => resolve(r.data as ArrayBuffer),
        fail: reject,
      }),
    )
    if (!active()) return ''
    status('正在读取招募公告……')
    const task = Taro.request<{ source: string }>({
      url: ai ? 'http://127.0.0.1:39998/read' : 'http://127.0.0.1:39997/read',
      method: 'POST',
      data,
      timeout: 60000,
      header: { 'content-type': 'application/octet-stream', 'X-FindTeam-OCR': 'devtools' },
    })
    register(() => task.abort())
    const res = await task
    if (res.statusCode === 200) source = res.data.source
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
  const task = Taro.request<import('@/utils/notice-model').Analysis>({
    url: 'http://127.0.0.1:39998/analyze',
    method: 'POST',
    timeout: 130000,
    header: { 'content-type': 'application/json', 'X-FindTeam-OCR': 'devtools' },
    data: { source, provider: 'deepseek' },
  })
  register(() => task.abort())
  const r = await task
  if (r.statusCode !== 200 || !r.data) throw Error('本机服务不可用')
  if (r.data.error) throw Error(r.data.error)
  return r.data
}
