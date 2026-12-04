import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createFleet, SCENE_TRIGGER_KEYS, TRIGGERS } from '../src/fleet.js';
import { buildDevice } from '../src/scooter.js';
import { normalizeConfig } from '../src/config.js';
import { normalizeScooter } from '../src/silence.js';
import { fakeClientFactory, rawScooter } from './helpers.js';

const config = normalizeConfig({ username: 'a', password: 'b', api_key: 'k' });

function setup(raw = [rawScooter()]) {
  const state = { raw, error: null };
  let time = 1_000_000;
  const clock = { advance: (ms) => (time += ms) };
  const fleet = createFleet({ createClient: fakeClientFactory(state), now: () => time });
  return { state, clock, fleet, gladys: createFakeGladys() };
}

const eventKeys = (gladys) => gladys.fake.sceneEvents.map((e) => e.key);

test('the discovery payload is valid for the fake Gladys (min/max/read_only/has_feedback)', async () => {
  const { fleet, gladys } = setup();
  const devices = await fleet.discover(gladys, config);
  assert.equal(devices.length, 1);
  for (const feature of devices[0].features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id} lacks ${key}`);
    }
    assert.equal(feature.read_only, true);
  }
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('external ids are built from the frame number', () => {
  const gladys = createFakeGladys();
  const device = buildDevice(gladys, normalizeScooter(rawScooter()));
  assert.equal(device.external_id, gladys.externalIds('scooter', 'VIN123').device);
});

test('a refresh publishes the states, skipping the unknown values', async () => {
  const { fleet, gladys } = setup([rawScooter({ range: null })]);
  await fleet.refresh(gladys, config);
  const [{ features }] = await fleet.discover(gladys, config);
  const id = (key) => features.find((f) => f.external_id.endsWith(key)).external_id;
  assert.equal(gladys.fake.lastState(id('battery-level')), 80);
  assert.equal(gladys.fake.lastState(id('odometer')), 1234);
  assert.equal(gladys.fake.lastState(id('charging')), 0);
  assert.equal(gladys.fake.lastState(id('range')), undefined);
});

test('the first read fires no event', async () => {
  const { fleet, gladys } = setup([rawScooter({ charging: true, alarmActivated: true })]);
  await fleet.refresh(gladys, config);
  assert.deepEqual(eventKeys(gladys), []);
});

test('transitions fire one event each, and only once', async () => {
  const { fleet, gladys, state, clock } = setup();
  await fleet.refresh(gladys, config);

  state.raw = [rawScooter({ status: 6, charging: true, batterySoc: 50 })];
  clock.advance(400_000);
  await fleet.refresh(gladys, config);
  assert.deepEqual(eventKeys(gladys), [TRIGGERS.CHARGE_STARTED]);

  clock.advance(400_000);
  await fleet.refresh(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'no repeat while charging');

  state.raw = [rawScooter({ charging: false, batterySoc: 100, alarmActivated: 'true' })];
  clock.advance(400_000);
  await fleet.refresh(gladys, config);
  assert.deepEqual(eventKeys(gladys).slice(1), [
    TRIGGERS.CHARGE_FINISHED,
    TRIGGERS.ALARM_TRIGGERED,
  ]);

  state.raw = [rawScooter({ batterySoc: 15 })];
  clock.advance(400_000);
  await fleet.refresh(gladys, config);
  assert.equal(eventKeys(gladys).at(-1), TRIGGERS.BATTERY_LOW);
  const low = gladys.fake.sceneEvents.at(-1).data;
  assert.equal(low.battery_level, 15);
  assert.equal(low.device, gladys.externalIds('scooter', 'VIN123').device);

  state.raw = [rawScooter({ batterySoc: 10 })];
  clock.advance(400_000);
  const count = gladys.fake.sceneEvents.length;
  await fleet.refresh(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, count, 'battery_low fires on the crossing only');
  assert.deepEqual(new Set(eventKeys(gladys)), new Set(SCENE_TRIGGER_KEYS));
});

test('polls are throttled to poll_frequency, a forced refresh is not', async () => {
  const { fleet, gladys, state, clock } = setup();
  await fleet.refresh(gladys, config);
  state.raw = [rawScooter({ batterySoc: 70 })];
  clock.advance(60_000);
  assert.equal((await fleet.refresh(gladys, config))[0].batterySoc, 80, 'skipped');
  assert.equal((await fleet.refresh(gladys, config, { force: true }))[0].batterySoc, 70);
});

test('a failing cloud read rejects and keeps the last known scooters', async () => {
  const { fleet, gladys, state } = setup();
  await fleet.refresh(gladys, config);
  state.error = new Error('down');
  await assert.rejects(fleet.refresh(gladys, config, { force: true }), /down/);
  assert.equal(fleet.scooters().length, 1);
  // The in-flight guard is released: the next read can succeed.
  state.error = null;
  await fleet.refresh(gladys, config, { force: true });
});
