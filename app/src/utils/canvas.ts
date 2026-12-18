import Taro from '@tarojs/taro'
import { formatRegion } from '@/utils/region'
import type { PlayerProfile, TeamProfile, CardConfig, CardFieldOptions, TeamCardFieldOptions, StatusCardSubject } from '@/types'
import {
  CARD_WIDTH,
  CARD_HEIGHT,
  SIDE,
  DEFAULT_CARD_FIELDS,
  DEFAULT_TEAM_CARD_FIELDS,
  getTheme,
  getTeamCardHeight,
} from './card/theme'
import type { CanvasContext, CardTheme } from './card/theme'
import {
  fillRoundedRect,
  strokeRoundedRect,
  listFrom,
  truncateText,
  drawWrappedText,
  wrapText,
  drawTextLines,
  drawTagRow,
  drawMetric,
  drawSectionTitle,
  drawPitchMarks,
  careerLabel,
  drawPhoto,
} from './card/draw'
import { resolveFileUrl } from '@/utils/request'
import { getRegistrationSubjects } from '@/utils/helpers'

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function getCanvasNode(canvasId: string) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const query = Taro.createSelectorQuery()
    const canvas: any = await new Promise((resolve) => {
      query
        .select(`#${canvasId}`)
        .fields({ node: true, size: true })
        .exec((res) => resolve(res[0]?.node ?? null))
    })
    if (canvas) return canvas
    await wait(150)
  }
  throw new Error('Canvas not found')
}

/**
 * 将 Canvas 2D 内容导出为临时图片路径。
 * 微信小程序的 Canvas 2D 必须传入 canvas 节点；H5 则按 canvasId 查找，
 * 故两个参数都传以同时兼容。
 */
export async function getCardImagePath(canvasId: string): Promise<string> {
  const canvas = await getCanvasNode(canvasId)
  const res = await Taro.canvasToTempFilePath({
    canvas,
    canvasId,
    x: 0,
    y: 0,
    width: canvas.width,
    height: canvas.height,
    destWidth: canvas.width,
    destHeight: canvas.height,
  } as any)
  return res.tempFilePath
}

/**
 * Draw player status card on a Canvas 2D element.
 */
export async function drawPlayerCard(
  canvasId: string,
  player: PlayerProfile,
  config: CardConfig,
  options: { fields?: Partial<CardFieldOptions>; scale?: number } = {},
): Promise<number> {
  const fields = { ...DEFAULT_CARD_FIELDS, ...options.fields }

  const positions = (player.positions ?? []).map((item) => item.position.name)
  const tacticalRoles = (player.tacticalRoles ?? []).map((item) => item.tacticalRole.name)
  const matchTypes = listFrom(player.matchTypes)
  const availabilityTypes = listFrom(player.availabilityTypes)
  const currentLocations = listFrom(player.currentLocations)
  const proLeagues = listFrom(player.proLeagues)
  const nationalTeamExp = listFrom(player.nationalTeamExp)
  const highlights = ([['职业', player.proHighlights], ['业余', player.amateurHighlights], ['校园', player.campusHighlights]] as const).flatMap(([label, items]) => (items ?? []).map((item, index) => `${label} ${index + 1}：${item}`))
  const careers = (player.careers ?? []).slice(0, 3)
  const careerRows = careers.length ? careers.map(careerLabel) : [player.latestTeam || '暂无履历']
  const statusLabels = [player.careerStatus, player.latestTeam, ...availabilityTypes].filter(Boolean) as string[]
  const location = currentLocations.join(' ') || player.residenceLocation || '-'
  const displayHighlights = highlights.length ? highlights : ['暂无高光记录，完善档案后将展示关键履历。']
  let locationLines: string[] = []
  let highlightLines: string[][] = []
  let locationHeight = 0
  let highlightHeight = 0
  let careerLines: string[][] = []
  let careerHeight = 150
  let contentTop = 366
  const { canvas, ctx, theme, height } = await prepareCard(canvasId, config, options.scale, (measureCtx, measureTheme) => {
    measureCtx.font = 'bold 30px sans-serif'
    locationLines = wrapText(measureCtx, location, 598)
    locationHeight = 60 + locationLines.length * 36
    measureCtx.font = '23px sans-serif'
    highlightLines = displayHighlights.map((highlight) => wrapText(measureCtx, highlight, 520))
    highlightHeight = 52 + highlightLines.reduce((total, lines) => total + lines.length * 30, 0) + (highlightLines.length - 1) * 10
    if (fields.careers) {
      careerLines = careerRows.map((career) => wrapText(measureCtx, career, 560))
      careerHeight = Math.max(150, 44 + careerLines.reduce((total, lines) => total + lines.length * 30, 0) + (careerLines.length - 1) * 8)
    }
    contentTop = fields.metrics ? 366 + locationHeight + 18 : 366
    let bottom = contentTop
    if (fields.status) bottom = drawTagRow(measureCtx, [...statusLabels, ...matchTypes], SIDE, bottom + 48, 642, measureTheme, 2, true) + 18
    if (fields.tactics) bottom = drawTagRow(measureCtx, [...tacticalRoles, ...proLeagues, ...nationalTeamExp], SIDE, bottom + 48, 642, measureTheme, 2, true) + 18
    if (fields.highlights) bottom += 48 + highlightHeight + 30
    if (fields.careers) bottom += 48 + careerHeight
    return Math.max(CARD_HEIGHT, bottom + 110)
  })

  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillStyle = theme.accentColor
  ctx.font = 'bold 22px sans-serif'
  ctx.fillText('PLAYER PROFILE', SIDE, 54)

  ctx.fillStyle = theme.titleColor
  ctx.font = 'bold 58px sans-serif'
  ctx.fillText(truncateText(ctx, player.realName || '未命名球员', 452), SIDE, 92)

  ctx.font = '24px sans-serif'
  ctx.fillStyle = theme.subtleColor
  ctx.fillText(truncateText(ctx, positions.join(' / ') || '位置待完善', 440), SIDE, 166)

  // Player poster photo (top-right), an independent upload field.
  const photoW = 168
  const photoH = 200
  const photoX = CARD_WIDTH - SIDE - photoW
  const photoY = 48
  await drawPhoto(ctx, canvas, resolveFileUrl(player.posterPhotoUrl), photoX, photoY, photoW, photoH, 20, theme)

  const metricTop = 260
  if (fields.metrics) {
    const metricWidth = (642 - 20) / 3
    drawMetric(ctx, SIDE, metricTop, metricWidth, '身高', player.height ? `${player.height}cm` : '-', theme)
    drawMetric(ctx, SIDE + metricWidth + 10, metricTop, metricWidth, '体重', player.weight ? `${player.weight}kg` : '-', theme)
    drawMetric(ctx, SIDE + (metricWidth + 10) * 2, metricTop, metricWidth, '惯用脚', player.preferredFoot || '-', theme)
    fillRoundedRect(ctx, SIDE, 366, 642, locationHeight, 18, theme.surfaceColor)
    strokeRoundedRect(ctx, SIDE, 366, 642, locationHeight, 18, theme.lineColor)
    ctx.font = '20px sans-serif'
    ctx.fillStyle = theme.subtleColor
    ctx.fillText('常驻地', SIDE + 22, 384)
    ctx.font = 'bold 30px sans-serif'
    ctx.fillStyle = theme.titleColor
    drawTextLines(ctx, locationLines, SIDE + 22, 414, 36)
  }

  let cursorY = contentTop
  if (fields.status) {
    drawSectionTitle(ctx, cursorY, '竞技状态', theme)
    cursorY += 48
    cursorY = drawTagRow(ctx, [...statusLabels, ...matchTypes], SIDE, cursorY, 642, theme, 2) + 18
  }

  if (fields.tactics) {
    drawSectionTitle(ctx, cursorY, '战术画像', theme)
    cursorY += 48
    cursorY = drawTagRow(ctx, [...tacticalRoles, ...proLeagues, ...nationalTeamExp], SIDE, cursorY, 642, theme, 2) + 18
  }

  if (fields.highlights) {
    drawSectionTitle(ctx, cursorY, '高光履历', theme)
    cursorY += 48
    fillRoundedRect(ctx, SIDE, cursorY, 642, highlightHeight, 20, theme.surfaceColor)
    strokeRoundedRect(ctx, SIDE, cursorY, 642, highlightHeight, 20, theme.lineColor)
    ctx.fillStyle = theme.statColor
    ctx.font = '24px sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    let highlightY = cursorY + 26
    highlightLines.forEach((lines, index) => {
      ctx.fillStyle = theme.accentColor
      ctx.font = 'bold 22px sans-serif'
      ctx.fillText(String(index + 1).padStart(2, '0'), SIDE + 28, highlightY + 2)
      ctx.fillStyle = theme.statColor
      ctx.font = '23px sans-serif'
      highlightY = drawTextLines(ctx, lines, SIDE + 78, highlightY, 30) + 10
    })
    cursorY += highlightHeight + 30
  }

  if (fields.careers) {
    drawSectionTitle(ctx, cursorY, '最近履历', theme)
    cursorY += 48
    fillRoundedRect(ctx, SIDE, cursorY, 642, careerHeight, 20, theme.surfaceColor)
    strokeRoundedRect(ctx, SIDE, cursorY, 642, careerHeight, 20, theme.lineColor)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    let rowY = cursorY + 24
    careerLines.forEach((lines) => {
      ctx.fillStyle = theme.accentColor
      ctx.beginPath()
      ctx.arc(SIDE + 31, rowY + 13, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = theme.statColor
      ctx.font = '23px sans-serif'
      rowY = drawTextLines(ctx, lines, SIDE + 54, rowY, 30) + 8
    })
  }

  ctx.fillStyle = theme.subtleColor
  ctx.font = '20px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('找踢Find Team · 让球队看见你', 375, height - 62)
  return height
}

async function prepareCard(
  canvasId: string,
  config: CardConfig,
  renderScale = 1,
  height: number | ((ctx: CanvasContext, theme: CardTheme) => number) = CARD_HEIGHT,
) {
  const canvas = await getCanvasNode(canvasId)
  const ctx = canvas.getContext('2d')
  const scale = Taro.getSystemInfoSync().pixelRatio * renderScale
  const theme = getTheme(config)
  const cardHeight = typeof height === 'function' ? height(ctx, theme) : height
  canvas.width = CARD_WIDTH * scale
  canvas.height = cardHeight * scale
  ctx.scale(scale, scale)
  ctx.fillStyle = theme.bgColor
  ctx.fillRect(0, 0, CARD_WIDTH, cardHeight)
  drawPitchMarks(ctx, theme)
  return { canvas, ctx, theme, height: cardHeight }
}

export async function drawTeamCard(
  canvasId: string,
  team: TeamProfile,
  config: CardConfig,
  options: { fields?: Partial<TeamCardFieldOptions>; scale?: number } = {},
): Promise<number> {
  const fields = { ...DEFAULT_TEAM_CARD_FIELDS, ...options.fields }
  const height = getTeamCardHeight(team, fields)
  const { canvas, ctx, theme } = await prepareCard(canvasId, config, options.scale, height)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillStyle = theme.accentColor
  ctx.font = 'bold 22px sans-serif'
  ctx.fillText('TEAM PROFILE', SIDE, 54)
  const names = [
    fields.teamShortName && team.teamShortName?.trim(),
    fields.teamName && (team.teamName?.trim() || '未命名球队'),
  ].filter((name): name is string => Boolean(name))
  names.forEach((name, index) => {
    ctx.fillStyle = index === 0 ? theme.titleColor : theme.subtleColor
    ctx.font = index === 0 ? 'bold 42px sans-serif' : '24px sans-serif'
    ctx.fillText(truncateText(ctx, name, 452), SIDE, 94 + index * 72)
  })
  await drawPhoto(ctx, canvas, resolveFileUrl(team.logoUrl), CARD_WIDTH - SIDE - 168, 48, 168, 200, 20, theme, { fit: 'contain', placeholder: '队徽', frame: false })

  if (fields.basics) {
    drawMetric(ctx, SIDE, 260, 316, '成立年份', team.foundedYear ? String(team.foundedYear) : '-', theme)
    drawMetric(ctx, 380, 260, 316, '所在地', formatRegion(team, true) || '-', theme)
  }

  let cursorY = fields.basics ? 380 : 270
  if (fields.registration) {
    const subjects = getRegistrationSubjects(team)
    drawSectionTitle(ctx, cursorY, '注册主体', theme)
    cursorY = drawTagRow(ctx, subjects.length ? subjects : ['待完善'], SIDE, cursorY + 46, 642, theme, 2) + 18
  }
  if (fields.competition) {
    drawSectionTitle(ctx, cursorY, '参赛信息', theme)
    ctx.fillStyle = theme.statColor
    ctx.font = '24px sans-serif'
    const name = team.competitionName || team.competitionNames?.join(' / ') || team.customCompetition || '赛事待完善'
    ctx.fillText(truncateText(ctx, name, 642), SIDE, cursorY + 46)
    ctx.fillStyle = theme.subtleColor
    ctx.font = '22px sans-serif'
    ctx.fillText(truncateText(ctx, [team.competitionLocationProvince, team.competitionLocationCity].filter(Boolean).join(' ') || '参赛地点待完善', 642), SIDE, cursorY + 80)
    cursorY += 132
  }
  if (fields.description) {
    drawSectionTitle(ctx, cursorY, '球队简介', theme)
    fillRoundedRect(ctx, SIDE, cursorY + 46, 642, 160, 20, theme.surfaceColor)
    ctx.fillStyle = theme.statColor
    ctx.font = '24px sans-serif'
    drawWrappedText(ctx, team.description || '暂无简介，完善球队资料后展示。', SIDE + 24, cursorY + 64, 594, 30, 4)
    cursorY += 228
  }
  const trophies = fields.trophyWall ? listFrom(team.trophyWallUrls).slice(0, 3) : []
  if (trophies.length) {
    drawSectionTitle(ctx, cursorY, '奖杯墙', theme)
    const width = (CARD_WIDTH - SIDE * 2 - 2 * 12) / 3
    for (let i = 0; i < trophies.length; i += 1) {
      await drawPhoto(ctx, canvas, resolveFileUrl(trophies[i]), SIDE + i * (width + 12), cursorY + 46, width, 200, 12, theme, { fit: 'contain', placeholder: '奖杯图片', frame: false })
    }
    cursorY += 264
  }
  if (fields.contact) {
    drawSectionTitle(ctx, cursorY, '社交二维码', theme)
    await drawPhoto(ctx, canvas, resolveFileUrl(team.socialQrUrl), SIDE, cursorY + 46, 148, 148, 0, theme, { fit: 'contain', backgroundColor: '#fff', placeholder: '暂无二维码' })
    ctx.fillStyle = theme.subtleColor
    ctx.font = '24px sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.fillText(team.socialQrUrl ? '扫码联系球队' : '在编辑球队中添加社交二维码', SIDE + 176, cursorY + 98)
  }
  ctx.fillStyle = theme.subtleColor
  ctx.font = '20px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillText('找踢Find Team · 让球员看见你', 375, height - 62)
  return height
}

export function drawStatusCard(canvasId: string, subject: StatusCardSubject, config: CardConfig, scale = 1) {
  return subject.kind === 'team'
    ? drawTeamCard(canvasId, subject.profile, config, { fields: subject.fields, scale })
    : drawPlayerCard(canvasId, subject.profile, config, { fields: subject.fields, scale })
}
