/** IANA zones follow DST; provider offsets are explicitly fixed offsets. */
export function phoneClock(now: Date, zone: string | null, offset: number | null, locale = 'ru') {
  if (!zone && offset === null) return null
  try {
    const date = zone ? now : new Date(now.getTime() + offset! * 60000)
    const timeZone = zone || 'UTC'
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(date))
    return {
      time: new Intl.DateTimeFormat(locale, { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date),
      date: new Intl.DateTimeFormat(locale, { timeZone, day: 'numeric', month: 'long' }).format(date),
      callable: hour >= 9 && hour < 18,
    }
  } catch { return null }
}
