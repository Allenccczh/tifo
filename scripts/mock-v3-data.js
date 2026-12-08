// Mocks V3 test data: jobs, ad banners, an invitation, a match-linked team.
// Uses direct HTTP to the local dev server so UTF-8 encoding is correct.
// Run: node scripts/mock-v3-data.js

const http = require('http')

function req(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const b = body ? JSON.stringify(body) : ''
    const headers = {}
    if (b) {
      headers['Content-Type'] = 'application/json; charset=utf-8'
      headers['Content-Length'] = Buffer.byteLength(b)
    }
    if (token) headers['Authorization'] = 'Bearer ' + token
    const r = http.request({ host: 'localhost', port: 3000, path, method, headers }, res => {
      let d = ''
      res.setEncoding('utf8')
      res.on('data', c => d += c)
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(d) }) }
        catch { resolve({ status: res.statusCode, body: d }) }
      })
    })
    r.on('error', reject)
    if (b) r.write(b)
    r.end()
  })
}

async function main() {
  // Login as admin
  const login = await req('POST', '/api/v1/auth/login/phone', { phone: '13800000000', password: 'admin123456' })
  if (login.body.code !== 0) throw new Error('admin login: ' + JSON.stringify(login.body))
  const adminToken = login.body.data.token
  console.log('admin token:', adminToken.slice(0, 24) + '...')

  // List existing jobs — delete any prior corrupt ones (title contains ???)
  const existing = await req('GET', '/api/v1/jobs', null, adminToken)
  for (const j of (existing.body?.data?.items ?? [])) {
    if (j.title?.includes('?')) {
      console.log('delete corrupt job', j.id, j.title)
      await req('DELETE', `/api/v1/admin/jobs/${j.id}`, null, adminToken)
    }
  }

  // Create 3 fresh Chinese jobs
  const jobs = [
    {
      teamId: 16, title: '中场招募 业余联赛', positions: [5, 6], headcount: 2,
      salaryMin: 3000, salaryMax: 6000, salaryUnit: 'month',
      locationProvince: '上海', locationCity: '上海',
      description: '上海海港寻找踏实肯练、位置感好的中场。', requirements: '身高 170+，体能达标。',
      status: 'published', auditStatus: 1,
    },
    {
      teamId: 15, title: '锋线球员 友谊赛', positions: [10, 11], headcount: 1,
      salaryMin: 800, salaryUnit: 'match',
      locationProvince: '北京', locationCity: '北京',
      description: '国米中国分部友谊赛临时招募前锋。', status: 'published', auditStatus: 1,
    },
    {
      teamId: 14, title: '门将 季后赛', positions: [1], headcount: 1,
      salaryUnit: 'season',
      locationProvince: '广东', locationCity: '深圳',
      description: '巴黎圣日耳曼深圳分部季后赛招募门将。', status: 'published', auditStatus: 1,
    },
  ]
  for (const j of jobs) {
    const r = await req('POST', '/api/v1/admin/jobs', j, adminToken)
    console.log('job created:', r.body.data?.id, r.body.data?.title)
  }

  // Create 2 ad banners
  const banners = [
    {
      imageUrl: '/uploads/seed-avatar-fixture-logo-shanghaiport.png',
      linkType: 'team', linkValue: '16', sortOrder: 1, enabled: true,
    },
    {
      imageUrl: '/uploads/seed-avatar-fixture-logo-inter.png',
      linkType: 'job', linkValue: '7', sortOrder: 2, enabled: true,
    },
  ]
  for (const b of banners) {
    const r = await req('POST', '/api/v1/admin/ad-banners', b, adminToken)
    console.log('banner created:', r.body.data?.id, r.body.data?.linkType, r.body.data?.linkValue)
  }

  // Register test player user if not already
  const login2 = await req('POST', '/api/v1/auth/login/phone', { phone: '13900000001', password: 'test123456' })
  console.log('test player userId:', login2.body.data?.userId)

  console.log('\nDONE. Log into H5 as 13800000000/admin123456 or 13900000001/test123456')
}

main().catch(e => { console.error(e); process.exit(1) })
