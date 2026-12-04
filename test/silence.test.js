import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSilenceClient, normalizeScooter } from '../src/silence.js';
import { rawScooter } from './helpers.js';

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

test('normalizeScooter flattens the cloud answer', () => {
  const s = normalizeScooter(rawScooter({ status: 6, charging: 'true', alarmActivated: 'true' }));
  assert.equal(s.frameNo, 'VIN123');
  assert.equal(s.charging, true);
  assert.equal(s.alarm, true);
  assert.equal(s.statusLabel, 'charge');
  assert.equal(s.batteryTemperature, null, 'temperatures only count while the scooter is on');
  assert.equal(s.latitude, 48.85);
});

test('normalizeScooter keeps missing numbers as null', () => {
  const s = normalizeScooter({ frameNo: 'X', status: 3, range: null, lastLocation: null });
  assert.equal(s.range, null);
  assert.equal(s.latitude, null);
  assert.equal(s.name, 'Silence X');
  assert.equal(s.batteryTemperature, null);
});

test('the client signs in once, then reuses the token', async () => {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    return url.includes('googleapis')
      ? json({ idToken: 'tok', expiresIn: '3600' })
      : json([rawScooter()]);
  };
  const client = createSilenceClient({ username: 'a@b.c', password: 'pw', apiKey: 'k', fetch });
  assert.equal((await client.listScooters()).length, 1);
  await client.listScooters();
  assert.equal(calls.filter((c) => c.url.includes('googleapis')).length, 1);
  assert.equal(calls[1].init.headers.authorization, 'Bearer tok');
});

test('a 401 triggers one new sign-in', async () => {
  let scooterCalls = 0;
  let logins = 0;
  const fetch = async (url) => {
    if (url.includes('googleapis')) {
      logins += 1;
      return json({ idToken: `tok${logins}` });
    }
    scooterCalls += 1;
    return scooterCalls === 1 ? json({}, 401) : json([rawScooter()]);
  };
  const client = createSilenceClient({ username: 'a', password: 'b', apiKey: 'k', fetch });
  assert.equal((await client.listScooters()).length, 1);
  assert.equal(logins, 2);
});

test('a refused sign-in is an auth error without the secrets in the message', async () => {
  const fetch = async () => json({ error: { message: 'INVALID_PASSWORD' } }, 400);
  const client = createSilenceClient({ username: 'a', password: 'secretpw', apiKey: 'k', fetch });
  await assert.rejects(client.listScooters(), (err) => {
    assert.equal(err.auth, true);
    assert.ok(!err.message.includes('secretpw'));
    return true;
  });
});

test('missing credentials fail before any request', async () => {
  const fetch = async () => assert.fail('no request expected');
  const client = createSilenceClient({ username: '', password: '', apiKey: '', fetch });
  await assert.rejects(client.listScooters(), /Missing/);
});

test('a network failure does not leak the URL', async () => {
  const fetch = async () => {
    throw new TypeError('fetch failed key=SECRET');
  };
  const client = createSilenceClient({ username: 'a', password: 'b', apiKey: 'SECRET', fetch });
  await assert.rejects(client.listScooters(), (err) => !err.message.includes('SECRET'));
});

test('an unexpected body is rejected', async () => {
  const fetch = async (url) =>
    url.includes('googleapis') ? json({ idToken: 't' }) : json({ not: 'a list' });
  const client = createSilenceClient({ username: 'a', password: 'b', apiKey: 'k', fetch });
  await assert.rejects(client.listScooters(), /Unexpected/);
});
