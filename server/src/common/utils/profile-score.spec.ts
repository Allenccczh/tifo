import { calcAgentProfileScore, calcPlayerProfileScore as calcProfileScore, calcTeamProfileScore } from './profile-score';

describe('agent completeness score', () => {
  const common = {
    name: '测试经纪', galleryUrls: ['/photo.png'], locationProvince: '浙江省', locationCity: '杭州市',
    description: '经纪介绍', resources: ['赛事'], socialQrUrl: '/qr.png',
  };

  it('gives both subjects 100 points for complete information', () => {
    expect(calcAgentProfileScore({ ...common, subjectType: 'individual', nationality: '中国', gender: 2 })).toBe(100);
    expect(calcAgentProfileScore({ ...common, subjectType: 'company', foundedYear: 2020 })).toBe(100);
  });

  it.each(['全国', '广东省', '北京市'])('counts %s without a city as complete', locationProvince => {
    expect(calcAgentProfileScore({ ...common, subjectType: 'company', foundedYear: 2020, locationProvince, locationCity: '' })).toBe(100);
  });

  it('awards partial personal basics and ignores company-only fields', () => {
    expect(calcAgentProfileScore({ ...common, subjectType: 'individual', nationality: '中国', foundedYear: 2020 })).toBe(95);
    expect(calcAgentProfileScore({ ...common, subjectType: 'company', nationality: '中国', gender: 2 })).toBe(90);
  });

  it('drops points for blanks and ignores certification and private proof', () => {
    expect(calcAgentProfileScore({
      ...common, subjectType: 'individual', isVerified: true, proofFileId: 1,
      galleryUrls: [' ', null], resources: '["  "]', locationProvince: '  ', locationCity: '',
    })).toBe(50);
    expect(calcAgentProfileScore(null)).toBe(0);
  });
});

describe('team completeness score', () => {
  const fields = [
    ['logoUrl', 10, '/logo.png'], ['teamName', 10, '队名'], ['foundedYear', 5, 2000],
    ['wechatId', 10, 'tifo_team'], ['locationCity', 5, '上海市'], ['description', 10, '球队介绍'],
    ['galleryUrls', 5, ['/photo.png']], ['registrationTypes', 10, ['民间组织']],
    ['businessLicenseUrl', 5, '/proof.png'], ['socialQrUrl', 5, '/qr.png'],
    ['teamShortName', 5, '简称'], ['homeStadium', 5, '主场'], ['trophyWallUrls', 5, '["/trophy.png"]'],
    ['competitionName', 5, '赛事'], ['competitionLocationProvince', 5, '上海市'],
  ] as const;

  it.each(fields)('%s contributes %i points', (key, weight, value) => {
    expect(calcTeamProfileScore({ [key]: value })).toBe(weight);
  });

  it('awards 100 for the complete profile', () => {
    expect(calcTeamProfileScore(Object.fromEntries(fields.map(([key, , value]) => [key, value])))).toBe(100);
  });

  it('accepts legacy registration and competition data once per scoring item', () => {
    expect(calcTeamProfileScore({ hasBusinessEntity: true, competitions: '[1]' })).toBe(15);
    expect(calcTeamProfileScore({ registrationTypes: '["学校"]', customCompetition: '旧赛事' })).toBe(15);
    expect(calcTeamProfileScore({ competitionName: '新赛事', customCompetition: '旧赛事', competitions: [1] })).toBe(5);
  });

  it('ignores blank contact, empty albums and certification status', () => {
    expect(calcTeamProfileScore({ wechatId: '  ', galleryUrls: [' ', null], trophyWallUrls: '[]', isVerified: true })).toBe(0);
    expect(calcTeamProfileScore(null)).toBe(0);
  });
});

function makeProfile(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 1,
    userId: 1,
    realName: '',
    nationality: '',
    gender: 0,
    birthDate: '',
    height: 0,
    weight: 0,
    preferredFoot: '',
    hukouProvince: '',
    matchTypes: [],
    auditStatus: 0,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  }
}

describe('calcProfileScore', () => {
  it('returns 0 for null', () => {
    expect(calcProfileScore(null)).toBe(0)
  })

  it('returns 0 for empty profile', () => {
    expect(calcProfileScore(makeProfile())).toBe(0)
  })

  it('returns 10 when only realName is filled', () => {
    expect(calcProfileScore(makeProfile({ realName: '张三' }))).toBe(10)
  })

  it('returns 100 when all fields are filled', () => {
    const full = makeProfile({
      realName: '张三',
      gender: 1,
      birthDate: '2000-01-01',
      height: 180,
      weight: 75,
      hukouProvince: '北京市',
      hukouCity: '北京市',
      educationStatus: '本科',
      matchTypes: ['职业'],
      positions: [{ id: 1, name: '前锋', code: 'FW' }] as any,
      careerStatus: '现役',
      latestTeam: '某某队',
      careers: [{ category: 'professional', teamName: '某队' }] as any,
      availabilityTypes: ['全职'],
      proHighlights: ['进球100个'],
      idNumber: '110101200001011234',
    })
    expect(calcProfileScore(full)).toBe(100)
  })

  it('handles matchTypes as JSON string', () => {
    const score = calcProfileScore(makeProfile({ matchTypes: '["职业","业余"]' }))
    expect(score).toBe(10) // only matchTypes weight
  })

  it('keeps the ID score when a verified profile only exposes a masked number', () => {
    const score = calcProfileScore(makeProfile({
      idNumber: undefined,
      idNumberMasked: '110***********002X',
      identityVerifiedAt: '2026-09-22T00:00:00.000Z',
    }))
    expect(score).toBe(5)
  })

  it('returns 0 for empty arrays', () => {
    expect(calcProfileScore(makeProfile({ matchTypes: [], positions: [] }))).toBe(0)
  })

  it('sums multiple fields correctly', () => {
    const profile = makeProfile({
      realName: '张三',   // 10
      gender: 1,          // 5
      birthDate: '2000-01-01', // 10
    })
    expect(calcProfileScore(profile)).toBe(25)
  })
})
