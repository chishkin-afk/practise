import { describe, expect, it } from 'vitest'
import { phoneClock } from '../app/utils/phoneClock'
import { loadCustomerContext } from '../app/utils/customerContext'
import { phonePlacements } from '../app/utils/phonePlacements'
import { installationRecovery } from '../app/utils/installationRecovery'

describe('phone clock', () => {
  it('handles DST and local date rollover', () => {
    expect(phoneClock(new Date('2026-07-01T08:00:00Z'), 'Europe/London', null)?.time).toBe('09:00')
    expect(phoneClock(new Date('2026-01-01T08:00:00Z'), 'Europe/London', null)?.time).toBe('08:00')
    expect(phoneClock(new Date('2026-01-01T22:00:00Z'), null, 180)?.date).toBe('2 января')
  })
  it('marks only 09:00 inclusive through 18:00 exclusive as daytime', () => {
    for (const [time, callable] of [['08:59', false], ['09:00', true], ['17:59', true], ['18:00', false]] as const) {
      expect(phoneClock(new Date(`2026-01-01T${time}:00Z`), 'UTC', null)?.callable).toBe(callable)
    }
    expect(phoneClock(new Date(), null, null)).toBeNull()
    expect(phoneClock(new Date(), 'not/a/zone', null)).toBeNull()
  })
})
describe('CRM context', () => {
  it('loads all deal contacts and company, deduplicating the primary contact', async () => {
    const calls: string[] = []
    const result = await loadCustomerContext('CRM_DEAL_DETAIL_TAB', { ID: '12' }, async (method, params) => {
      calls.push(`${method}:${params.id}`)
      if (method === 'crm.deal.get') return { TITLE: 'Deal', CONTACT_ID: 1, COMPANY_ID: 5 }
      if (method === 'crm.deal.contact.items.get') return [{ CONTACT_ID: 1 }, { CONTACT_ID: 2 }]
      if (method === 'crm.contact.get') return { NAME: 'Client', PHONE: [{ VALUE: '+79161234567' }, { VALUE: '+442079460018' }] }
      return { TITLE: 'Company', EMAIL: [{ VALUE: 'example@example.com' }] }
    })
    expect(result.customers).toHaveLength(4)
    expect(result.customers[1]?.phones).toHaveLength(2)
    expect(calls.filter(value => value === 'crm.contact.get:1')).toHaveLength(1)
    expect(result.partial).toBe(false)
  })
  it('reports denied linked records without discarding accessible ones', async () => {
    const result = await loadCustomerContext('CRM_LEAD_DETAIL_TAB', { ID: 2 }, async method => {
      if (method === 'crm.lead.get') return { NAME: 'Lead', COMPANY_ID: 1 }
      throw new Error('Access denied')
    })
    expect(result.customers[0]?.name).toBe('Lead')
    expect(result.partial).toBe(true)
  })
  it('reads smart process clients using entityTypeId from the placement', async () => {
    const result = await loadCustomerContext('CRM_DYNAMIC_183_DETAIL_TAB', { ID: 12 }, async (method, params) => {
      if (method === 'crm.item.get') {
        expect(params).toEqual({ entityTypeId: 183, id: 12 })
        return { item: { title: 'Booking', contactIds: [1, 2], companyId: 4 } }
      }
      return { TITLE: 'Linked client' }
    })
    expect(result.customers).toHaveLength(4)
  })
  it('shows call number without a CRM record and rejects missing card id', async () => {
    const call = async () => { throw new Error('should not call') }
    const result = await loadCustomerContext('CALL_CARD', { PHONE_NUMBER: '+79161234567' }, call)
    expect(result.customers[0]?.phones[0]?.value).toBe('+79161234567')
    await expect(loadCustomerContext('CRM_CONTACT_DETAIL_TAB', { ID: 'undefined' }, call)).rejects.toThrow('UNSUPPORTED_CONTEXT')
  })
  it('registers only available supported placements', () => {
    expect(phonePlacements(['CRM_CONTACT_DETAIL_TAB', 'CRM_DYNAMIC_183_DETAIL_TAB', 'CALL_CARD', 'TASK_VIEW_TAB', 'CRM_CONTACT_DETAIL_TAB']))
      .toEqual(['CRM_CONTACT_DETAIL_TAB', 'CRM_DYNAMIC_183_DETAIL_TAB', 'CALL_CARD'])
  })
})


describe('missing installation recovery', () => {
  const missingInstall = { statusCode: 401, data: { error: 'Application is not installed on this portal' } }
  it('sends an administrator to the installer and asks other employees to contact them', () => {
    expect(installationRecovery(missingInstall, true)).toBe('install')
    expect(installationRecovery(missingInstall, false)).toBe('administrator')
  })
  it('does not recover other auth errors, network errors or untrusted message text', () => {
    for (const error of [
      null,
      new Error('Application is not installed on this portal'),
      { ...missingInstall, statusCode: 503 },
      { statusCode: 401, data: { error: 'Invalid Bitrix24 credentials' } },
      { statusCode: 401 },
      { statusCode: 401, data: 'Application is not installed on this portal' }
    ]) {
      expect(installationRecovery(error, true)).toBeNull()
    }
  })
})
