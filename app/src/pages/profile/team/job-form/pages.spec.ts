import { it, expect } from 'vitest'
import { mergePages } from './pages'
it('joins consecutive captures and flags mixed teams', () => {
  expect(mergePages(['甲队\n中锋招募 2人', '中锋招募2人\n报名截止'])).toBe('甲队\n中锋招募 2人\n报名截止')
  expect(() => mergePages(['球队名称：甲', '球队名称：乙'])).toThrow('分开')
})
