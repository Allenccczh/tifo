import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const phone = process.argv[2]
  const password = process.argv[3]
  if (!phone || !password) {
    console.error('Usage: ts-node prisma/add-admin.ts <phone> <password>')
    process.exit(1)
  }

  const hashed = await bcrypt.hash(password, 10)
  const openid = `phone_${phone}`

  const user = await prisma.user.upsert({
    where: { openid },
    update: { phone, password: hashed, userType: 9, isActive: true },
    create: { openid, phone, password: hashed, userType: 9, isActive: true, nickname: '管理员' },
  })

  console.log(`✓ Admin upserted: id=${user.id}, phone=${user.phone}, userType=${user.userType}`)
}

main().finally(() => prisma.$disconnect())
