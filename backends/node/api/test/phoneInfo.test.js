import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspectPhone, createPhoneService, PhoneInputError } from '../services/phoneInfo.js';
import { parseUtcOffset } from '../services/chtoData.js';

test('Russian national format is normalized without inventing a timezone or carrier', () => {
  const phone = inspectPhone('8 (916) 123-45-67');
  assert.equal(phone.number, '+79161234567');
  assert.equal(phone.country, 'RU');
  assert.equal(phone.type, 'MOBILE');
  assert.equal(phone.timezone, null);
  assert.ok(phone.timezones.includes('Europe/Moscow'));
  assert.equal(phone.operator, null);
  assert.equal(phone.portability, 'unknown');
});
test('shared country codes are resolved by full number, not prefix alone', () => {
  assert.equal(inspectPhone('+7 701 123 4567').country, 'KZ');
  assert.equal(inspectPhone('+1 416 555 0123').country, 'CA');
});
test('single-zone country and extension survive normalization', () => {
  const result = inspectPhone('+44 20 7946 0018 ext. 123');
  assert.equal(result.timezone, 'Europe/London');
  assert.equal(result.extension, '123');
});
test('reject empty, malformed, oversized and multiple numbers', () => {
  for (const phone of [null, {}, 123, '', 'abc', '+7 12', '1'.repeat(101), '+79161234567, +442079460018']) {
    assert.throws(() => inspectPhone(phone), PhoneInputError);
  }
});
test('provider timezone ranges are never shown as a precise time', () => {
  assert.equal(parseUtcOffset('UTC+3/UTC+12'), null);
  assert.equal(parseUtcOffset('UTC+5:30'), 330);
  assert.equal(parseUtcOffset('UTC-3'), -180);
  assert.equal(parseUtcOffset('UTC+25'), null);
});
const provider = overrides => ({ phone: '+7 916 123-45-67', qc: 0, region: 'Москва', provider: 'Test carrier', timezone: 'UTC+3', ...overrides });
const lookupWith = data => createPhoneService({ fetchImpl: async (url, init) => {
  assert.equal(url, 'https://chtodata.ru/api/v1/clean/phone');
  assert.deepEqual(JSON.parse(init.body), ['+79161234567']);
  assert.ok(init.signal);
  assert.equal(init.redirect, 'error');
  assert.equal(init.headers.Authorization, undefined);
  assert.equal(init.headers['X-Secret'], undefined);
  return { ok: true, json: async () => [data] };
} });
test('enrichment uses confirmed matching result, never invents porting history', async () => {
  const result = await lookupWith(provider({}))('+79161234567');
  assert.equal(result.operator, 'Test carrier');
  assert.equal(result.utcOffset, 180);
  assert.equal(result.timezoneSource, 'provider');
  assert.equal(result.portability, 'unknown');
});
test('provider failure, ambiguity, different number and disabled enrichment retain offline results', async () => {
  for (const data of [provider({ qc: 1 }), provider({ phone: '+7 916 999-99-99' }), null]) {
    const result = await lookupWith(data)('+79161234567');
    assert.equal(result.enrichment, 'unconfirmed');
    assert.equal(result.operator, null);
  }
  const lookup = createPhoneService({ fetchImpl: async () => { throw new Error('timeout'); } });
  assert.equal((await lookup('+79161234567')).enrichment, 'unavailable');
  assert.equal((await createPhoneService({ enabled: false, fetchImpl: () => { throw new Error('must not fetch'); } })('+79161234567')).enrichment, 'disabled');
});


test('foreign numbers use offline data without sharing them with the registry service', async () => {
  const lookup = createPhoneService({ fetchImpl: () => { throw new Error('must not fetch'); } });
  const result = await lookup('+442079460018');
  assert.equal(result.enrichment, 'disabled');
  assert.equal(result.timezone, 'Europe/London');
});
