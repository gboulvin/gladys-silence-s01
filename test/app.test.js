import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { registerHandlers } from '../src/app.js';
import { createFleet } from '../src/fleet.js';
import { fakeClientFactory, rawScooter } from './helpers.js';

test('a Gladys error right after the connection does not escape the listener', async () => {
  const gladys = createFakeGladys({ config: { username: 'a@b.c', password: 'pw' } });
  const fleet = createFleet({ createClient: fakeClientFactory({ raw: [rawScooter()] }) });
  registerHandlers(gladys, { fleet });
  const read = gladys.getConfig.bind(gladys);
  let reads = 0;
  gladys.getConfig = async () => {
    reads += 1;
    if (reads > 1) throw new Error('GET /config failed (503)');
    return read();
  };
  await gladys.connect();
  assert.equal(reads, 2);
  // The configuration the SDK read on connection was used: the scooter is published.
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});
