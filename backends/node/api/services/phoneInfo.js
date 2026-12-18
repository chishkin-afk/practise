import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import ct from 'countries-and-timezones';
import { createChtoDataClient } from './chtoData.js';

export class PhoneInputError extends Error {}

export function inspectPhone(input) {
  if (typeof input !== 'string' || input.length > 100 || !input.trim()) {
    throw new PhoneInputError('INVALID_PHONE');
  }
  // National numbers are interpreted as Russian; international input must use +.
  const parsed = parsePhoneNumberFromString(input.trim(), { defaultCountry: 'RU', extract: false });
  if (!parsed?.isValid()) throw new PhoneInputError('INVALID_PHONE');
  const country = parsed.country ?? null;
  const timezones = country ? (ct.getCountry(country)?.timezones ?? []) : [];
  return {
    input, number: parsed.number, formatted: parsed.formatInternational(),
    extension: parsed.ext ?? null, country, callingCode: parsed.countryCallingCode,
    type: parsed.getType() ?? 'UNKNOWN', region: null, city: null, operator: null,
    timezones, timezone: timezones.length === 1 ? timezones[0] : null,
    utcOffset: null, timezoneSource: timezones.length === 1 ? 'country' : 'unknown',
    portability: 'unknown', enrichment: 'disabled', checkedAt: new Date().toISOString(),
  };
}

/** Local phone metadata with optional registry enrichment. */
export function createPhoneService({ enabled = true, fetchImpl = fetch, logger = console } = {}) {
  const lookupRegistry = createChtoDataClient({ fetchImpl, logger });
  return async function lookup(input) {
    const result = inspectPhone(input);
    if (!enabled || result.country !== 'RU') return result;

    const registry = await lookupRegistry(result.number);
    if (registry.enrichment !== 'available') {
      return { ...result, enrichment: registry.enrichment };
    }
    return {
      ...result,
      region: registry.region,
      city: registry.city,
      operator: registry.operator,
      // Prefer IANA rules for countries with one zone (including DST).
      utcOffset: result.timezone ? null : registry.utcOffset,
      timezoneSource: result.timezone ? 'country' : registry.utcOffset === null ? 'unknown' : 'provider',
      enrichment: registry.enrichment,
      // Open allocations do not establish the current carrier after porting.
    };
  };
}
