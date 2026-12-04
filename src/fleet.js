// -----------------------------------------------------------------------------
// The fleet: the scooters of the account, as last read from the Silence cloud.
//
// One cloud call serves every scooter. `refresh` reads, publishes the states
// and fires the scene triggers on the TRANSITIONS (never on the first read,
// never once per poll: the core admits 300 events/minute).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { createSilenceClient } from './silence.js';
import { buildDevice, buildStates, deviceExternalId } from './scooter.js';

const logger = createLogger({ name: 'fleet' });

// Scene trigger keys, as declared in the manifest `scene_triggers`.
export const TRIGGERS = {
  CHARGE_STARTED: 'charge_started',
  CHARGE_FINISHED: 'charge_finished',
  ALARM_TRIGGERED: 'alarm_triggered',
  BATTERY_LOW: 'battery_low',
};
export const SCENE_TRIGGER_KEYS = Object.values(TRIGGERS);

// A read due within the next half-minute runs now (Gladys' poll ticks drift).
const POLL_TOLERANCE_MS = 30_000;

/**
 * @param {{ createClient?: typeof createSilenceClient, now?: () => number }} [deps]
 */
export function createFleet({ createClient = createSilenceClient, now = Date.now } = {}) {
  let client = null;
  let clientKey = '';
  let scooters = [];
  let previous = new Map();
  let lastRead = null;
  let inflight = null;

  function clientFor(config) {
    const key = JSON.stringify([config.username, config.password, config.api_key]);
    if (!client || key !== clientKey) {
      client = createClient({
        username: config.username,
        password: config.password,
        apiKey: config.api_key,
      });
      clientKey = key;
    }
    return client;
  }

  async function fireEvents(gladys, scooter, before, config) {
    const device = deviceExternalId(gladys, scooter);
    const fire = (key, extra = {}) =>
      gladys
        .publishSceneEvent(key, { device, ...extra })
        .catch((err) => logger.error(`Scene event ${key} failed`, err));
    if (!before) {
      return;
    }
    if (!before.charging && scooter.charging) {
      await fire(TRIGGERS.CHARGE_STARTED, { battery_level: scooter.batterySoc });
    }
    if (before.charging && !scooter.charging) {
      await fire(TRIGGERS.CHARGE_FINISHED, { battery_level: scooter.batterySoc });
    }
    if (!before.alarm && scooter.alarm) {
      await fire(TRIGGERS.ALARM_TRIGGERED, {
        latitude: scooter.latitude,
        longitude: scooter.longitude,
      });
    }
    const threshold = config.low_battery_threshold;
    const wasLow = before.batterySoc !== null && before.batterySoc <= threshold;
    if (!wasLow && scooter.batterySoc !== null && scooter.batterySoc <= threshold) {
      await fire(TRIGGERS.BATTERY_LOW, { battery_level: scooter.batterySoc });
    }
  }

  async function doRefresh(gladys, config) {
    const list = await clientFor(config).listScooters();
    const before = previous;
    scooters = list;
    previous = new Map(list.map((s) => [s.frameNo, s]));
    lastRead = now();
    await gladys.publishChangedStates(list.flatMap((s) => buildStates(gladys, s)));
    for (const scooter of list) {
      await fireEvents(gladys, scooter, before.get(scooter.frameNo), config);
    }
    return list;
  }

  return {
    /** Scooters as last read (empty before the first successful read). */
    scooters: () => scooters,

    /** Discovery payload: reads the cloud. */
    async discover(gladys, config) {
      const list = await this.refresh(gladys, config, { force: true });
      return list.map((s) => buildDevice(gladys, s));
    },

    /**
     * Read the cloud, at most once per `poll_frequency` unless `force`d.
     * Concurrent calls share one request. Resolves the scooters.
     */
    async refresh(gladys, config, { force = false } = {}) {
      if (
        !force &&
        lastRead !== null &&
        now() - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
      ) {
        return scooters;
      }
      inflight ??= doRefresh(gladys, config).finally(() => {
        inflight = null;
      });
      return inflight;
    },
  };
}
