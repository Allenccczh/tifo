// Compare explicit issuers and recruitment headings, never incidental mentions or signatures.
export function mixedNotice(text: string) {
  const labels = new Set<string>()
  const headings = new Set<string>()
  const seasons = new Set<string>()
  for (const line of text.split('\n')) {
    const s = line.replace(/\s/g, '').replace(/^关于/, '')
    const label = s.match(/^(?:球队名称|俱乐部名称|招募球队|球队|队名)[：:为]([^，,；;。]+)/)?.[1]
    if (label) {
      if (/[、]|(?:队|俱乐部)[和与].+(?:队|俱乐部)$/.test(label)) return true
      labels.add(label.replace(/足球俱乐部$|足球队$/, '') || label)
    }
    const title = s.replace(/^(?:招募标题|标题)[：:]/, '')
    if (!/(?:招募公告|试训公告|招募简章|招募令)$/.test(title)) continue
    const season = title.match(/(20\d{2})赛季/)?.[1]
    if (season) seasons.add(season)
    const club = title.replace(/^20\d{2}(?:年度|年|赛季)/, '')
      .match(/^([\u4e00-\u9fffA-Za-z0-9·]{1,22}?)(?:足球俱乐部|足球队)/)?.[1]
    if (club) headings.add(club)
  }
  return labels.size > 1 || (labels.size === 0 && headings.size > 1) || seasons.size > 1
}
