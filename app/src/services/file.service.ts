import { upload } from '@/utils/request'

export function uploadFile(filePath: string, purpose?: string): Promise<string> {
  return upload(filePath, purpose)
}
