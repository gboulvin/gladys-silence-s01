// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`). Scene TRIGGERS are fired by
// src/fleet.js. Never fire a scene event as a consequence of an action: a scene
// bound to that event would loop through the integration.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { deviceExternalId } from './scooter.js';

const logger = createLogger({ name: 'scenes' });

/**
 * @param {ReturnType<import('./fleet.js').createFleet>} fleet
 */
export function createSceneActions(fleet) {
  return {
    // Read the cloud now (instead of waiting for the next poll) and return
    // the fresh figures of the chosen scooter.
    async refresh_scooter(gladys, { fields, config }) {
      logger.info(`Scene action refresh_scooter <- ${fields.device}`);
      const scooters = await fleet.refresh(gladys, config, { force: true });
      const scooter = scooters.find((s) => deviceExternalId(gladys, s) === fields.device);
      if (!scooter) {
        throw new Error('Unknown scooter');
      }
      return {
        battery_level: scooter.batterySoc ?? 0,
        range_km: scooter.range ?? 0,
        charging: scooter.charging,
      };
    },
  };
}
