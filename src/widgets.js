// -----------------------------------------------------------------------------
// Dashboard widget `scooter_status`: the essentials of the first scooter of
// the account. The tiles bound to a device feature are LIVE (they follow the
// published states); the status rows are computed here.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, featureExternalId, deviceExternalId } from './scooter.js';

const logger = createLogger({ name: 'widgets' });

export const SCOOTER_STATUS_WIDGET = 'scooter_status';
const ACTIONS = { REFRESH: 'refresh' };

const STATUS_TEXT = {
  idle: { en: 'Parked', fr: 'À l’arrêt', de: 'Geparkt', es: 'Aparcado' },
  'moving-no-key': {
    en: 'Moving without key',
    fr: 'En mouvement sans clé',
    de: 'Bewegung ohne Schlüssel',
    es: 'En movimiento sin llave',
  },
  city: { en: 'City mode', fr: 'Mode ville', de: 'Stadtmodus', es: 'Modo ciudad' },
  eco: { en: 'Eco mode', fr: 'Mode éco', de: 'Eco-Modus', es: 'Modo eco' },
  sport: { en: 'Sport mode', fr: 'Mode sport', de: 'Sportmodus', es: 'Modo sport' },
  'battery-out': {
    en: 'Battery removed',
    fr: 'Batterie retirée',
    de: 'Batterie entnommen',
    es: 'Batería retirada',
  },
  charge: { en: 'Charging', fr: 'En charge', de: 'Lädt', es: 'Cargando' },
  unknown: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
};

/**
 * @param {ReturnType<import('./fleet.js').createFleet>} fleet
 */
export function createWidgets(fleet) {
  return {
    [SCOOTER_STATUS_WIDGET]: {
      async get(gladys) {
        logger.debug(`onWidgetGet <- ${SCOOTER_STATUS_WIDGET}`);
        const scooter = fleet.scooters()[0];
        if (!scooter) {
          return {
            ttl_seconds: 60,
            components: [
              {
                type: 'text',
                variant: 'body',
                text: {
                  en: 'No scooter yet: fill in your Silence account in the integration settings.',
                  fr: 'Aucun scooter : renseignez votre compte Silence dans la configuration.',
                  de: 'Noch kein Roller: Silence-Konto in der Konfiguration eintragen.',
                  es: 'Aún sin scooter: indica tu cuenta Silence en la configuración.',
                },
              },
            ],
          };
        }
        const tile = (label, icon, key) => ({
          type: 'value',
          label,
          icon,
          device_feature: featureExternalId(gladys, scooter, key),
        });
        const alarmItem = {
          label: { en: 'Alarm', fr: 'Alarme', de: 'Alarm', es: 'Alarma' },
          icon: 'bell',
          value: scooter.alarm
            ? { en: 'Triggered', fr: 'Déclenchée', de: 'Ausgelöst', es: 'Activada' }
            : { en: 'Quiet', fr: 'Calme', de: 'Ruhig', es: 'Tranquila' },
          color: scooter.alarm ? WIDGET_COLORS.DANGER : WIDGET_COLORS.SUCCESS,
        };
        const items = [
          {
            label: { en: 'Status', fr: 'État', de: 'Status', es: 'Estado' },
            icon: 'activity',
            value: STATUS_TEXT[scooter.statusLabel] ?? STATUS_TEXT.unknown,
            color: scooter.charging ? WIDGET_COLORS.INFO : WIDGET_COLORS.NEUTRAL,
          },
          alarmItem,
        ];
        if (scooter.latitude !== null && scooter.longitude !== null) {
          items.push({
            label: {
              en: 'Last position',
              fr: 'Dernière position',
              de: 'Letzte Position',
              es: 'Última posición',
            },
            icon: 'map-pin',
            value: `${scooter.latitude.toFixed(4)}, ${scooter.longitude.toFixed(4)}`,
            color: WIDGET_COLORS.NEUTRAL,
          });
        }
        return {
          ttl_seconds: 300,
          components: [
            tile(
              { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },
              'battery',
              FEATURE.BATTERY,
            ),
            tile(
              { en: 'Range', fr: 'Autonomie', de: 'Reichweite', es: 'Autonomía' },
              'navigation',
              FEATURE.RANGE,
            ),
            tile(
              { en: 'Odometer', fr: 'Compteur', de: 'Kilometerstand', es: 'Cuentakilómetros' },
              'map',
              FEATURE.ODOMETER,
            ),
            { type: 'status', items },
            {
              type: 'button',
              label: {
                en: 'Refresh now',
                fr: 'Actualiser',
                de: 'Jetzt aktualisieren',
                es: 'Actualizar ahora',
              },
              icon: 'refresh-cw',
              style: 'secondary',
              action: {
                key: ACTIONS.REFRESH,
                params: { device: deviceExternalId(gladys, scooter) },
              },
            },
          ],
        };
      },

      async action(gladys, { actionKey, config }) {
        logger.info(`onWidgetAction <- ${SCOOTER_STATUS_WIDGET}.${actionKey}`);
        if (actionKey === ACTIONS.REFRESH) {
          await fleet.refresh(gladys, config, { force: true });
          return {
            en: 'Scooter data refreshed.',
            fr: 'Données du scooter actualisées.',
            de: 'Rollerdaten aktualisiert.',
            es: 'Datos del scooter actualizados.',
          };
        }
        throw new Error(`Unknown widget action: ${actionKey}`);
      },
    },
  };
}

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  gladys.requestWidgetRefresh(SCOOTER_STATUS_WIDGET);
}
