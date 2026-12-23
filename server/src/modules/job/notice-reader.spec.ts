import { JobController } from './job.controller'
import { readAnnouncement } from './notice-reader'
import { ForbiddenException, BadRequestException } from '@nestjs/common'

it('rejects non-team readers and non-document files', async () => {
  const controller = new JobController(null as any)
  const file = { buffer: Buffer.from('not an image') } as Express.Multer.File
  expect(() => controller.noticeText({ activeRole: 'player' }, file)).toThrow(ForbiddenException)
  const old = process.env.FT_RECRUIT_PYTHON
  try {
    process.env.FT_RECRUIT_PYTHON = 'unused'
    await expect(readAnnouncement(file)).rejects.toThrow(BadRequestException)
  } finally {
    if (old) process.env.FT_RECRUIT_PYTHON = old
    else delete process.env.FT_RECRUIT_PYTHON
  }
})
