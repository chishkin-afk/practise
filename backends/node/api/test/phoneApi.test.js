import { test } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
process.env.JWT_SECRET = 'test-secret';
const { createApp } = await import('../app.js');
const { createPhoneService } = await import('../services/phoneInfo.js');

test('phone endpoint requires JWT, validates inputs and rate limits a portal independently', async t => {
  const app = createApp({ accounts: {}, clientId: 'test', jwtSecret: 'test-secret', phoneLookup: createPhoneService({ enabled: false }) });
  const server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}/api/phone/lookup`;
  const request = (body, token) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const token = jwt.sign({ member_id: 'portal-1' }, 'test-secret', { expiresIn: '1h' });
  assert.equal((await request({ phone: '+79161234567' })).status, 401);
  assert.equal((await request({ phone: '+79161234567' }, 'forged')).status, 401);
  assert.equal((await request({ phone: 'bad' }, token)).status, 400);
  const ok = await request({ phone: '+79161234567' }, token);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  assert.equal((await ok.json()).number, '+79161234567');
  for (let i = 0; i < 58; i++) await request({ phone: '+79161234567' }, token);
  assert.equal((await request({ phone: '+79161234567' }, token)).status, 429);
  const another = jwt.sign({ member_id: 'portal-2' }, 'test-secret');
  assert.equal((await request({ phone: '+79161234567' }, another)).status, 200);
});
