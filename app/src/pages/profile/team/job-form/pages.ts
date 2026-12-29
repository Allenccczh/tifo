export function mergePages(parts: string[]) {
  let result = ''
  for (const part of parts) {
    const page = part.trim().replace(/\r/g, '')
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
