import { BadRequestException, ServiceUnavailableException } from '@nestjs/common'
import { execFile } from 'node:child_process'
import { resolve } from 'node:path'

let reading = false
export async function readAnnouncement(file?: Express.Multer.File) {
  const python = process.env.FT_RECRUIT_PYTHON
  if (!python || reading) throw new ServiceUnavailableException('识别服务未启用或正在使用')
  const data = file?.buffer
  if (
    !data ||
    data.length > 10485760 ||
    !['255044462d', 'ffd8ff', '89504e470d0a1a0a'].some((magic) =>
      data.subarray(0, 8).toString('hex').startsWith(magic),
    )
  )
    throw new BadRequestException('请选择 PDF、JPG 或 PNG')
  reading = true
  try {
    return await new Promise<{ source: string }>((ok, fail) => {
      const child = execFile(
        python,
        [resolve(process.cwd(), 'tools/recruit/reader.py')],
        {
          timeout: 50000,
          killSignal: 'SIGKILL',
          maxBuffer: 256 * 1024,
          env: { PATH: process.env.PATH, PYTHONUTF8: '1' },
        },
        (error, stdout) => {
          try {
            if (!error) {
              const { source } = JSON.parse(stdout)
              if (typeof source === 'string' && source.trim() && source.length <= 20000) return ok({ source })
            }
          } catch {
            /* never log document text */
          }
          fail(new BadRequestException('无法识别，请换清晰文件或粘贴文字'))
        },
      )
      child.stdin?.on('error', () => {}).end(data)
    })
  } finally {
    reading = false
  }
}
