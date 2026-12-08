import { parseJsonArray, getRegistrationSubjects } from './helpers'

describe('parseJsonArray', () => {
  it('returns array as-is', () => {
    expect(parseJsonArray(['a', 'b'])).toEqual(['a', 'b'])
  })

  it('parses JSON string', () => {
    expect(parseJsonArray('["a","b"]')).toEqual(['a', 'b'])
  })

  it('returns empty for non-array JSON', () => {
    expect(parseJsonArray('"hello"')).toEqual([])
  })

  it('returns empty for null', () => {
    expect(parseJsonArray(null)).toEqual([])
  })
})

describe('getRegistrationSubjects', () => {
  it('returns parsed registrationTypes as-is when no business entity', () => {
    expect(getRegistrationSubjects({ registrationTypes: ['俱乐部主体', '学校'] }))
      .toEqual(['俱乐部主体', '学校'])
  })

  it('appends 工商主体 for legacy hasBusinessEntity teams', () => {
    expect(getRegistrationSubjects({ registrationTypes: ['俱乐部主体'], hasBusinessEntity: true }))
      .toEqual(['俱乐部主体', '工商主体'])
  })

  it('parses JSON-string registrationTypes and appends 工商主体', () => {
    expect(getRegistrationSubjects({ registrationTypes: '["学校"]', hasBusinessEntity: true }))
      .toEqual(['学校', '工商主体'])
  })

  it('does not duplicate 工商主体 when already present', () => {
    expect(getRegistrationSubjects({ registrationTypes: ['工商主体'], hasBusinessEntity: true }))
      .toEqual(['工商主体'])
  })

  it('omits 工商主体 when hasBusinessEntity is false or missing', () => {
    expect(getRegistrationSubjects({ registrationTypes: ['学校'], hasBusinessEntity: false }))
      .toEqual(['学校'])
    expect(getRegistrationSubjects({})).toEqual([])
  })
})
