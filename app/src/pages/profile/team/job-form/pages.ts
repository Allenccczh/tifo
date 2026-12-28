export function mergePages(parts: string[]) {
  let result = ''
  const teams = new Set<string>(),
    titles = new Set<string>()
  for (const part of parts) {
    const page = part.trim().replace(/\r/g, '')
    for (const line of page.split('\n')) {
      const t = line.replace(/\s/g, '')
      const team =
        t.match(/^(?:球队名称|俱乐部名称|招募球队)[：:](.+)$/)?.[1] || t.match(/^(.{2,24}足球俱乐部)/)?.[1]
      if (team) teams.add(team)
      if (/^.{2,40}(?:招募公告|试训公告|招募简章)$/.test(t)) titles.add(t)
    }
    if (teams.size > 1 || titles.size > 1) throw Error('可能包含不同球队或多份公告，请分开上传')
    const tail = result.replace(/\s/g, '').slice(-4000),
      head = page.replace(/\s/g, '')
    let n = Math.min(tail.length, head.length)
    while (n >= 5 && !tail.endsWith(head.slice(0, n))) n--
    let i = 0
    if (n >= 5) while (n > 0 && i < page.length) if (!/\s/.test(page[i++])) n--
    result = [result, page.slice(i).trim()].filter(Boolean).join('\n')
  }
  if (result.length > 20000) throw Error('公告超过两万字，请精简后重试')
  return result
}
