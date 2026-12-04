import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createFleet, TRIGGERS } from '../src/fleet.js';
import { createSceneActions } from '../src/scenes.js';
import { SCOOTER_STATUS_WIDGET, createWidgets, refreshWidgets } from '../src/widgets.js';
import { buildDevice } from '../src/scooter.js';
import { normalizeConfig } from '../src/config.js';
import { normalizeScooter } from '../src/silence.js';
import { fakeClientFactory, rawScooter } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ username: 'a', password: 'b', api_key: 'k' });
const keysOf = (list) => (list ?? []).map((e) => e.key);

function setup(raw = [rawScooter({ status: 6, charging: true })]) {
  const state = { raw, error: null };
  const fleet = createFleet({ createClient: fakeClientFactory(state) });
  return {
    fleet,
    state,
    gladys: createFakeGladys(),
    actions: createSceneActions(fleet),
    widgets: createWidgets(fleet),
  };
}

test('refresh_scooter reads the cloud and returns only declared outputs', async () => {
  const { actions, gladys } = setup();
  const device = gladys.externalIds('scooter', 'VIN123').device;
  const outputs = await actions.refresh_scooter(gladys, { fields: { device }, config });
  assert.deepEqual(outputs, { battery_level: 80, range_km: 90, charging: true });
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'refresh_scooter').outputs);
  for (const key of Object.keys(outputs)) assert.ok(declared.includes(key));
});

test('refresh_scooter fails on an unknown scooter', async () => {
  const { actions, gladys } = setup();
  await assert.rejects(
    actions.refresh_scooter(gladys, { fields: { device: 'nope' }, config }),
    /Unknown scooter/,
  );
});

test('trigger data only carries declared keys', async () => {
  const { fleet, state, gladys } = setup([rawScooter()]);
  await fleet.refresh(gladys, config, { force: true });
  state.raw = [rawScooter({ status: 6, charging: true, alarmActivated: true, batterySoc: 5 })];
  await fleet.refresh(gladys, config, { force: true });
  assert.ok(gladys.fake.sceneEvents.length >= 3);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const k of Object.keys(data)) assert.ok(declared.includes(k), `${key}.${k}`);
  }
  assert.ok(gladys.fake.sceneEvents.some((e) => e.key === TRIGGERS.ALARM_TRIGGERED));
});

test('the widget content is valid and its live tiles reference published features', async () => {
  const { fleet, widgets, gladys } = setup();
  await fleet.refresh(gladys, config, { force: true });
  const content = await widgets[SCOOTER_STATUS_WIDGET].get(gladys, { config });
  assert.deepEqual(validateWidgetContent(content), []);
  const published = new Set(
    buildDevice(gladys, normalizeScooter(rawScooter())).features.map((f) => f.external_id),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 3);
  for (const tile of tiles) assert.ok(published.has(tile.device_feature));
});

test('the widget explains itself before the first read', async () => {
  const { widgets, gladys } = setup();
  const content = await widgets[SCOOTER_STATUS_WIDGET].get(gladys, { config });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components[0].text.fr);
});

test('the refresh button works and unknown actions fail', async () => {
  const { fleet, widgets, gladys } = setup();
  const widget = widgets[SCOOTER_STATUS_WIDGET];
  await fleet.refresh(gladys, config, { force: true });
  const { components } = await widget.get(gladys, { config });
  const { action } = components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, {
    actionKey: action.key,
    params: action.params,
    config,
  });
  assert.ok(toast.en && toast.en.length <= 200);
  await assert.rejects(widget.action(gladys, { actionKey: 'x', params: {}, config }), /Unknown/);
});

test('refreshWidgets nudges the widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, [SCOOTER_STATUS_WIDGET]);
});
