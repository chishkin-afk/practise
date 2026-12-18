import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import ct from 'countries-and-timezones';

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

// A range (UTC+3/UTC+12) must never be treated as a single offset.
export function parseUtcOffset(value) {
  const match = /^UTC([+-])(\d{1,2})(?::([0-5]\d))?$/.exec(value ?? '');
  if (!match) return null;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return minutes <= 14 * 60 ? minutes * (match[1] === '-' ? -1 : 1) : null;
}

/** Free registry lookup; no API key. The endpoint is fixed to prevent credential/phone forwarding to arbitrary hosts. */
export function createPhoneService({ enabled = true, fetchImpl = fetch, logger = console } = {}) {
  return async function lookup(input) {
    const result = inspectPhone(input);
    // Registry enrichment is relevant only for Russian numbers.
    if (!enabled || result.country !== 'RU') return result;
    const startedAt = Date.now();
    let upstreamStatus = null;
    let stage = 'request';
    try {
      const response = await fetchImpl('https://chtodata.ru/api/v1/clean/phone', {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify([result.number]),
        signal: AbortSignal.timeout(5000),
      });
      upstreamStatus = response.status;
      if (!response.ok) throw new Error('Provider unavailable');
      stage = 'response';
      const data = (await response.json())?.[0];
      // Do not attach data to a different or ambiguously corrected number.
      const providerNumber = typeof data?.phone === 'string'
        ? parsePhoneNumberFromString(data.phone, 'RU')?.number : null;
      if (data?.qc !== 0 || providerNumber !== result.number) {
        return { ...result, enrichment: 'unconfirmed' };
      }
      const text = value => typeof value === 'string' ? value.slice(0, 150) : null;
      const utcOffset = parseUtcOffset(data.timezone);
      return {
        ...result, region: text(data.region), city: text(data.city), operator: text(data.provider),
        // Prefer IANA rules for countries with one zone (including DST).
        utcOffset: result.timezone ? null : utcOffset,
        timezoneSource: result.timezone ? 'country' : utcOffset === null ? 'unknown' : 'provider',
        enrichment: 'available',
        // Open numbering allocations do not establish the current carrier after porting.
      };
    } catch (error) {
      // Allowlisted diagnostics only: never log input, response bodies, URLs or raw exceptions.
      const code = error?.cause?.code;
      const networkCodes = ['ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'CERT_HAS_EXPIRED', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE'];
      const reason = error?.name === 'TimeoutError' ? 'timeout'
        : upstreamStatus !== null && (upstreamStatus < 200 || upstreamStatus >= 300) ? 'http_error'
          : stage === 'response' ? 'invalid_response' : 'network_error';
      logger.warn('Phone registry lookup unavailable', {
        provider: 'chtodata', reason, status: upstreamStatus,
        networkCode: networkCodes.includes(code) ? code : null,
        elapsedMs: Date.now() - startedAt,
      });
      return { ...result, enrichment: 'unavailable' };
    }
  };
}
