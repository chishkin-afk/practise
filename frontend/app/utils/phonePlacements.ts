export function phonePlacements(available: unknown): string[] {
  if (!Array.isArray(available)) throw new Error('Invalid placement.list response')
  return [...new Set(available.filter((value): value is string => typeof value === 'string'
    && (value === 'CALL_CARD' || /^CRM_(LEAD|CONTACT|COMPANY|DEAL|DYNAMIC_\d+)_DETAIL_TAB$/.test(value))))]
}
