export interface PhoneInfo {
  input: string
  number: string
  formatted: string
  extension: string | null
  country: string | null
  callingCode: string
  type: string
  region: string | null
  city: string | null
  operator: string | null
  timezones: string[]
  timezone: string | null
  utcOffset: number | null
  timezoneSource: 'country' | 'provider' | 'unknown'
  portability: 'unknown'
  enrichment: 'disabled' | 'available' | 'unavailable' | 'unconfirmed'
  checkedAt: string
}

export interface CustomerInfo {
  key: string
  name: string
  kind: string
  phones: { value: string, label: string }[]
  emails: string[]
  position: string
}
