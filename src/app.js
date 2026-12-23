// -----------------------------------------------------------------------------
// SDK wiring of the Silence S01 integration: every handler, registered on the
// given client BEFORE connect(). Kept out of index.js so the tests can run it
// against the SDK's fake Gladys.
// -----------------------------------------------------------------------------

import { logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './config.js';
import { createFleet } from './fleet.js';
import { buildDevice, deviceExternalId } from './scooter.js';
import { createSceneActions } from './scenes.js';
import { createWidgets, refreshWidgets } from './widgets.js';

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ fleet?: ReturnType<typeof createFleet> }} [options] the fleet, injectable for the tests
 */
export function registerHandlers(gladys, { fleet = createFleet() } = {}) {
  const SCENE_ACTIONS = createSceneActions(fleet);
  const WIDGETS = createWidgets(fleet);

  // Current configuration (hot-reloaded via onConfigUpdated).
  let config = normalizeConfig();

  // Read the cloud and publish the scooters found (idempotent upsert).
  async function syncDevices({ force = true } = {}) {
    const scooters = await fleet.refresh(gladys, config, { force });
    await gladys.publishDiscoveredDevices(scooters.map((s) => buildDevice(gladys, s)));
  }

  // --- Discovery: Gladys asks for the list of devices --------------------------
  gladys.onScanRequest(async () => {
    logger.info('onScanRequest -> publishing discovered devices');
    await syncDevices();
  });

  // All features are read-only: there is no command to run.
  gladys.onSetValue(async (device) => {
    throw new Error(`${device.external_id} is read-only`);
  });

  // --- Polling: Gladys asks to refresh a device --------------------------------
  // One cloud read serves every scooter, and runs at most once per
  // `poll_frequency` (see src/fleet.js).
  gladys.onPoll(async (device) => {
    const known = fleet.scooters().some((s) => deviceExternalId(gladys, s) === device.external_id);
    if (!known) {
      logger.debug(`onPoll skipped for ${device.external_id}`);
      return;
    }
    await fleet.refresh(gladys, config);
  });

  // --- Manifest action: the "Test the connection" button -----------------------
  gladys.onAction('test_login', async () => {
    try {
      const scooters = await fleet.refresh(gladys, config, { force: true });
      return {
        en: `Connected: ${scooters.length} scooter(s) found.`,
        fr: `Connecté : ${scooters.length} scooter(s) trouvé(s).`,
        de: `Verbunden: ${scooters.length} Roller gefunden.`,
        es: `Conectado: ${scooters.length} scooter(s) encontrado(s).`,
      };
    } catch (err) {
      logger.error('test_login failed', err.message);
      return {
        en: `Connection failed: ${err.message}`,
        fr: `Échec de la connexion : ${err.message}`,
        de: `Verbindung fehlgeschlagen: ${err.message}`,
        es: `Error de conexión: ${err.message}`,
      };
    }
  });

  // --- Scene actions and dashboard widgets -------------------------------------
  // Scene TRIGGERS need no handler: src/fleet.js fires them.
  for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
  }
  for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
    gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }

  // --- Configuration updated by the user ---------------------------------------
  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('onConfigUpdated -> new configuration received');
    config = normalizeConfig(newConfig);
    await connectAndPublish();
  });

  async function connectAndPublish() {
    try {
      await syncDevices();
      refreshWidgets(gladys);
      await gladys.setConnectionStatus(true);
    } catch (err) {
      // The message never contains a credential (see src/silence.js).
      logger.error('Silence cloud read failed', err.message);
      await gladys
        .setConnectionStatus(false, {
          en: 'Silence cloud unreachable or credentials refused, check the configuration.',
          fr: 'Cloud Silence injoignable ou identifiants refusés, vérifiez la configuration.',
          de: 'Silence-Cloud nicht erreichbar oder Zugangsdaten abgelehnt, Konfiguration prüfen.',
          es: 'Nube Silence inaccesible o credenciales rechazadas, revisa la configuración.',
        })
        .catch(() => {});
    }
  }

  // --- Connection lifecycle ----------------------------------------------------
  // Nobody awaits this listener: an error escaping it would stop the container.
  // When Gladys refuses the read, the SDK still holds the configuration it read
  // just before emitting 'connected'.
  const onConnected = async () => {
    config = normalizeConfig(await gladys.getConfig().catch(() => gladys.config));
    await connectAndPublish();
  };
  gladys.on('connected', () =>
    onConnected().catch((err) => logger.error(`Start failed: ${err.message}`)),
  );
}
