// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the Silence fleet (src/fleet.js). It holds
// NO cloud logic: the reads and the events live in src/. This
// file only:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the discovered devices.
//
// Environment variables provided by the Gladys supervisor to the container:
//   - GLADYS_HOST_API_URL         (host API URL)
//   - GLADYS_INTEGRATION_TOKEN    (integration-scoped JWT)
//   - GLADYS_INTEGRATION_SELECTOR (integration identifier)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { createFleet } from './src/fleet.js';
import { buildDevice, deviceExternalId } from './src/scooter.js';
import { createSceneActions } from './src/scenes.js';
import { createWidgets, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const fleet = createFleet();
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
gladys.on('connected', async () => {
  config = normalizeConfig(await gladys.getConfig());
  await connectAndPublish();
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Silence S01 integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
