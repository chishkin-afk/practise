import type { CustomerInfo } from '../../shared/types/phone'

export type CrmCall = (method: string, params: Record<string, unknown>) => Promise<unknown>
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const positiveId = (value: unknown): number | null => {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function customerFromRecord(value: unknown, kind: string, id: number): CustomerInfo {
  const row = record(value)
  const multi = (field: unknown) => Array.isArray(field) ? field.map(record) : []
  return {
    key: `${kind}:${id}`,
    kind,
    name: String(row.TITLE || [row.NAME, row.SECOND_NAME, row.LAST_NAME].filter(Boolean).join(' ') || row.title || `#${id}`),
    phones: multi(row.PHONE).filter(p => typeof p.VALUE === 'string' && p.VALUE.trim()).map(p => ({ value: String(p.VALUE), label: String(p.VALUE_TYPE ?? 'WORK') })),
    emails: multi(row.EMAIL).filter(p => typeof p.VALUE === 'string').map(p => String(p.VALUE)),
    position: String(row.POST ?? ''),
  }
}

/** All reads run as the current iframe user, so CRM permissions remain authoritative. */
export async function loadCustomerContext(placement: string, options: Record<string, unknown>, call: CrmCall): Promise<{ customers: CustomerInfo[], partial: boolean }> {
  if (placement === 'CALL_CARD') {
    const kind = String(options.CRM_ENTITY_TYPE ?? '').toLowerCase()
    const id = positiveId(options.CRM_ENTITY_ID)
    let customers: CustomerInfo[] = []
    let partial = false
    if (['lead', 'contact', 'company', 'deal'].includes(kind) && id) {
      try {
        const related = await loadCustomerContext(`CRM_${kind.toUpperCase()}_DETAIL_TAB`, { ID: id }, call)
        customers = related.customers
        partial = related.partial
      } catch { partial = true }
    }
    const phone = typeof options.PHONE_NUMBER === 'string' ? options.PHONE_NUMBER : ''
    if (phone && phone !== 'undefined') customers.unshift({ key: 'call', kind: 'call', name: '', phones: [{ value: phone, label: 'WORK' }], emails: [], position: '' })
    return { customers, partial }
  }
  const match = /^CRM_(LEAD|CONTACT|COMPANY|DEAL|DYNAMIC_\d+)_DETAIL_TAB$/.exec(placement)
  const id = positiveId(options.ID)
  if (!match || !id) throw new Error('UNSUPPORTED_CONTEXT')
  const kind = match[1]!.toLowerCase()
  const dynamicType = kind.startsWith('dynamic_') ? positiveId(kind.slice(8)) : null
  const result = await call(dynamicType ? 'crm.item.get' : `crm.${kind}.get`, dynamicType ? { entityTypeId: dynamicType, id } : { id })
  const row = dynamicType ? record(record(result).item) : record(result)
  const customers = [customerFromRecord(row, kind.startsWith('dynamic') ? 'dynamic' : kind, id)]
  const contacts = new Set<number>()
  const addContact = (value: unknown) => { const contactId = positiveId(value); if (contactId) contacts.add(contactId) }
  if (kind !== 'contact') addContact(row.CONTACT_ID ?? row.contactId)
  if (Array.isArray(row.contactIds)) row.contactIds.forEach(addContact)
  let partial = false
  if (kind === 'deal') {
    try {
      const bindings = await call('crm.deal.contact.items.get', { id })
      if (Array.isArray(bindings)) bindings.forEach(item => addContact(record(item).CONTACT_ID))
    } catch { partial = true }
  }
  for (const contactId of contacts) {
    try { customers.push(customerFromRecord(await call('crm.contact.get', { id: contactId }), 'contact', contactId)) }
    catch { partial = true }
  }
  const companyId = kind !== 'company' ? positiveId(row.COMPANY_ID ?? row.companyId) : null
  if (companyId) {
    try { customers.push(customerFromRecord(await call('crm.company.get', { id: companyId }), 'company', companyId)) }
    catch { partial = true }
  }
  return { customers, partial }
}
