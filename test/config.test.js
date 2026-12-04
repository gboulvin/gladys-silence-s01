import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig forces types and bounds', () => {
  const config = normalizeConfig({
    username: ' me@example.com ',
    poll_frequency: '10',
    low_battery_threshold: '150',
  });
  assert.equal(config.username, 'me@example.com');
  assert.equal(config.poll_frequency, 60, 'one minute minimum');
  assert.equal(config.low_battery_threshold, 100);
});

test('normalizeConfig falls back on the default for a non-numeric value', () => {
  assert.equal(normalizeConfig({ poll_frequency: 'abc' }).poll_frequency, 300);
});
