type UploadItem = { status?: string; url?: string }
type SelectedFile = { tempFilePath?: string; path?: string }

const TEMPORARY_URL = /^(?:blob:|data:|file:|wxfile:|https?:\/\/tmp(?:\/|$))/i

export function getSelectedFilePath(file: SelectedFile): string {
  const filePath = file.tempFilePath || file.path
  if (!filePath) throw new Error('无法读取所选图片，请重新选择')
  return filePath
}

export function getPersistedUploadUrl(files: UploadItem[] | undefined, label: string): string | undefined {
  const file = files?.[0]
  if (!file) return undefined
  if (file.status !== 'success' || !file.url || TEMPORARY_URL.test(file.url)) {
    throw new Error(`${label}上传失败或尚未完成，请重新选择图片`)
  }
  return file.url
}

export function getCompletedUploadUrls(files: UploadItem[]): string[] {
  return files.flatMap((file) => file.status === 'success' && file.url && !TEMPORARY_URL.test(file.url) ? [file.url] : [])
}

export function getPersistedUploadUrls(files: UploadItem[] | undefined, label: string): string[] | undefined {
  if (!files) return undefined
  const urls = getCompletedUploadUrls(files)
  if (urls.length !== files.length) {
    throw new Error(`${label}存在上传失败或尚未完成的图片，请重新选择`)
  }
  return urls
}
