import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

const ENDPOINT = 'https://chtodata.ru/api/v1/clean/phone';
const TIMEOUT_MS = 5000;
const NETWORK_CODES = new Set([
  'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_SOCKET', 'CERT_HAS_EXPIRED',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
]);

// A range (UTC+3/UTC+12) must never be treated as a single offset.
export function parseUtcOffset(value) {
  const match = /^UTC([+-])(\d{1,2})(?::([0-5]\d))?$/.exec(value ?? '');
  if (!match) return null;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return minutes <= 14 * 60 ? minutes * (match[1] === '-' ? -1 : 1) : null;
}

/** ChtoData transport, response validation, normalization and safe diagnostics. */
export function createChtoDataClient({ fetchImpl = fetch, logger = console } = {}) {
  return async function lookup(number) {
    const startedAt = Date.now();
    let upstreamStatus = null;
    let stage = 'request';
    try {
      const response = await fetchImpl(ENDPOINT, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify([number]),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      upstreamStatus = response.status;
      if (!response.ok) throw new Error('Provider unavailable');
      stage = 'response';
      const data = (await response.json())?.[0];
      const providerNumber = typeof data?.phone === 'string'
        ? parsePhoneNumberFromString(data.phone, 'RU')?.number : null;
      // Do not attach data to a different or ambiguously corrected number.
      if (data?.qc !== 0 || providerNumber !== number) {
        return { enrichment: 'unconfirmed' };
      }
      const text = value => typeof value === 'string' ? value.slice(0, 150) : null;
      return {
        enrichment: 'available',
        region: text(data.region),
        city: text(data.city),
        operator: text(data.provider),
        utcOffset: parseUtcOffset(data.timezone),
      };
    } catch (error) {
      const code = error?.cause?.code;
      const reason = error?.name === 'TimeoutError' ? 'timeout'
        : upstreamStatus !== null && (upstreamStatus < 200 || upstreamStatus >= 300) ? 'http_error'
          : stage === 'response' ? 'invalid_response' : 'network_error';
      logger.warn('Phone registry lookup unavailable', {
        provider: 'chtodata', reason, status: upstreamStatus,
        networkCode: NETWORK_CODES.has(code) ? code : null,
        elapsedMs: Date.now() - startedAt,
      });
      return { enrichment: 'unavailable' };
    }
  };
}
