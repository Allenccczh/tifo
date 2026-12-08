import { View, Text } from '@tarojs/components'
import {
  Cell, CellGroup, Divider, Image,
} from '@nutui/nutui-react-taro'
import BrandLoading from '@/components/brand-loading/brand-loading'
import {
  IconTrophy,
  IconShield,
  IconJersey,
  IconFootball,
  IconShieldCheck,
  IconMedal,
  IconWhistle,
  IconSearch,
  IconEdit,
  IconLocation as IconLocationTifo,
  IconStar,
  IconMessage,
} from '@/components/icons/tifo-icons'
import matchHero from '@/assets/images/home-hero-match.svg'
import teamHero from '@/assets/images/home-hero-team.svg'
import playerHero from '@/assets/images/home-hero-player.svg'
import './brand.scss'

const paletteGroups = [
  {
    title: '暖色表面',
    swatches: [
      { label: 'Cream Soft', token: '--tifo-color-surface-cream-soft', hex: '#fffefb' },
      { label: 'Cream', token: '--tifo-color-surface-cream', hex: '#fffdf6' },
      { label: 'Cream Strong', token: '--tifo-color-surface-cream-strong', hex: '#f5efdf' },
      { label: 'Warm', token: '--tifo-color-surface-warm', hex: '#f7f1df' },
      { label: 'Gold', token: '--tifo-color-surface-gold', hex: '#f3e7c9' },
      { label: 'Gold Strong', token: '--tifo-color-surface-gold-strong', hex: '#e3d29c' },
    ],
  },
  {
    title: '品牌色',
    swatches: [
      { label: 'Primary', token: '--tifo-color-primary', hex: '#0b7a48' },
      { label: 'Deep', token: '--tifo-color-brand-deep', hex: '#14352a', dark: true },
      { label: 'Field', token: '--tifo-color-brand-field', hex: '#0b7a48' },
      { label: 'Accent', token: '--tifo-color-brand-accent', hex: '#d96a1d' },
      { label: 'Deep Strong', token: '--tifo-color-brand-deep-strong', hex: '#0b2119', dark: true },
      { label: 'Field Strong', token: '--tifo-color-brand-field-strong', hex: '#075b35', dark: true },
    ],
  },
  {
    title: '天空蓝',
    swatches: [
      { label: 'Sky', token: '--tifo-color-sky', hex: '#7db7f0' },
      { label: 'Mist', token: '--tifo-color-sky-mist', hex: '#b4c7d9' },
      { label: 'Clear', token: '--tifo-color-sky-clear', hex: '#8fc7ff' },
      { label: 'Night', token: '--tifo-color-sky-night', hex: '#223a52', dark: true },
      { label: 'Night Strong', token: '--tifo-color-sky-night-strong', hex: '#142638', dark: true },
      { label: 'Clear Strong', token: '--tifo-color-sky-clear-strong', hex: '#5aa8f2' },
    ],
  },
]

const customIcons = [
  { label: '赛事', node: <IconTrophy size={24} color="var(--tifo-color-primary)" /> },
  { label: '球队', node: <IconShield size={24} color="var(--tifo-color-primary)" /> },
  { label: '球员', node: <IconJersey size={24} color="var(--tifo-color-primary)" /> },
  { label: '位置', node: <IconFootball size={24} color="var(--tifo-color-primary)" /> },
  { label: '安全', node: <IconShieldCheck size={24} color="var(--tifo-color-primary)" /> },
  { label: '高光', node: <IconMedal size={24} color="var(--tifo-color-primary)" /> },
  { label: '比赛', node: <IconWhistle size={24} color="var(--tifo-color-primary)" /> },
  { label: '搜索', node: <IconSearch size={22} color="var(--tifo-color-brand-deep)" /> },
  { label: '编辑', node: <IconEdit size={22} color="var(--tifo-color-brand-deep)" /> },
  { label: '地区', node: <IconLocationTifo size={22} color="var(--tifo-color-brand-deep)" /> },
  { label: '收藏', node: <IconStar size={22} color="var(--tifo-color-brand-deep)" /> },
  { label: '消息', node: <IconMessage size={22} color="var(--tifo-color-brand-deep)" /> },
]

const heroCards = [
  { title: 'Match Hero', description: '比赛页动势插画', src: matchHero },
  { title: 'Team Hero', description: '球队页徽章插画', src: teamHero },
  { title: 'Player Hero', description: '球员页人物插画', src: playerHero },
]

export default function DevBrandPage() {
  return (
    <View className="dev-brand-page page-container">
      <CellGroup title="动态 Loading 组件">
        <Cell>
          <View className="dev-loading-preview">
            <BrandLoading
              title="正在同步示例页素材"
              description="这里直接预览我们新做的动态 loading 组件效果。"
            />
          </View>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="主题色卡">
        <Cell>
          <View className="dev-palette-groups">
            {paletteGroups.map((group) => (
              <View key={group.title} className="dev-palette-group">
                <Text className="dev-palette-group__title">{group.title}</Text>
                <View className="dev-palette-grid">
                  {group.swatches.map((swatch) => (
                    <View key={swatch.token} className="dev-swatch">
                      <View
                        className="dev-swatch__chip"
                        style={{ background: `var(${swatch.token})` }}
                      >
                        <Text className={`dev-swatch__hex${swatch.dark ? ' dev-swatch__hex--light' : ''}`}>{swatch.hex}</Text>
                      </View>
                      <Text className="dev-swatch__label">{swatch.label}</Text>
                      <Text className="dev-swatch__token">{swatch.token}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="踢否 自定义图标">
        <Cell>
          <View className="dev-icon-grid">
            {customIcons.map((item) => (
              <View key={item.label} className="dev-icon-card">
                <View className="dev-icon-card__art">{item.node}</View>
                <Text className="dev-icon-card__label">{item.label}</Text>
              </View>
            ))}
          </View>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="首页 Hero SVG">
        <Cell>
          <View className="dev-hero-grid">
            {heroCards.map((hero) => (
              <View key={hero.title} className="dev-hero-card">
                <Image src={hero.src} width="100%" height={96} fit="cover" radius="12" />
                <Text className="dev-hero-card__title">{hero.title}</Text>
                <Text className="dev-hero-card__description">{hero.description}</Text>
              </View>
            ))}
          </View>
        </Cell>
      </CellGroup>
    </View>
  )
}
