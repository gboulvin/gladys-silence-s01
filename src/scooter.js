// -----------------------------------------------------------------------------
// Device type: SCOOTER. One Gladys device per scooter of the Silence account,
// all features read-only (the cloud API is only used to read).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'scooter';

// Feature keys: part of the external ids, never rename them.
export const FEATURE = {
  BATTERY: 'battery-level',
  RANGE: 'range',
  ODOMETER: 'odometer',
  SPEED: 'speed',
  CHARGING: 'charging',
  ALARM: 'alarm',
  BATTERY_TEMPERATURE: 'battery-temperature',
  STATUS: 'status',
};

const C = DEVICE_FEATURE_CATEGORIES;
const T = DEVICE_FEATURE_TYPES;
const U = DEVICE_FEATURE_UNITS;

// Every feature carries name, min, max, read_only and has_feedback.
const FEATURES = [
  {
    key: FEATURE.BATTERY,
    name: 'Battery level',
    category: C.ELECTRICAL_VEHICLE_BATTERY,
    type: T.ELECTRICAL_VEHICLE_BATTERY.BATTERY_LEVEL,
    unit: U.PERCENT,
    min: 0,
    max: 100,
    read: (s) => s.batterySoc,
  },
  {
    key: FEATURE.RANGE,
    name: 'Estimated range',
    category: C.ELECTRICAL_VEHICLE_BATTERY,
    type: T.ELECTRICAL_VEHICLE_BATTERY.BATTERY_RANGE_ESTIMATE,
    unit: U.KM,
    min: 0,
    max: 500,
    read: (s) => s.range,
  },
  {
    key: FEATURE.BATTERY_TEMPERATURE,
    name: 'Battery temperature',
    category: C.ELECTRICAL_VEHICLE_BATTERY,
    type: T.ELECTRICAL_VEHICLE_BATTERY.BATTERY_TEMPERATURE,
    unit: U.CELSIUS,
    min: -40,
    max: 100,
    read: (s) => s.batteryTemperature,
  },
  {
    key: FEATURE.ODOMETER,
    name: 'Odometer',
    category: C.ELECTRICAL_VEHICLE_STATE,
    type: T.ELECTRICAL_VEHICLE_STATE.ODOMETER,
    unit: U.KM,
    min: 0,
    max: 1_000_000,
    read: (s) => s.odometer,
  },
  {
    key: FEATURE.SPEED,
    name: 'Speed',
    category: C.ELECTRICAL_VEHICLE_DRIVE,
    type: T.ELECTRICAL_VEHICLE_DRIVE.SPEED,
    unit: U.KILOMETER_PER_HOUR,
    min: 0,
    max: 150,
    read: (s) => s.speed,
  },
  {
    key: FEATURE.CHARGING,
    name: 'Charging',
    category: C.ELECTRICAL_VEHICLE_CHARGE,
    type: T.ELECTRICAL_VEHICLE_CHARGE.CHARGE_ON,
    min: 0,
    max: 1,
    read: (s) => (s.charging ? 1 : 0),
  },
  {
    key: FEATURE.ALARM,
    name: 'Alarm triggered',
    category: C.ELECTRICAL_VEHICLE_COMMAND,
    type: T.ELECTRICAL_VEHICLE_COMMAND.ALARM,
    min: 0,
    max: 1,
    read: (s) => (s.alarm ? 1 : 0),
  },
  {
    key: FEATURE.STATUS,
    name: 'Status',
    category: C.TEXT,
    type: T.TEXT.TEXT,
    min: 0,
    max: 0,
    text: true,
    read: (s) => s.statusLabel,
  },
];

export function deviceExternalId(gladys, scooter) {
  return gladys.externalIds(DEVICE_TYPE, scooter.frameNo).device;
}

export function featureExternalId(gladys, scooter, key) {
  return gladys.externalIds(DEVICE_TYPE, scooter.frameNo).feature(key);
}

/** The discovery payload of one scooter. */
export function buildDevice(gladys, scooter) {
  const ids = gladys.externalIds(DEVICE_TYPE, scooter.frameNo);
  return {
    name: scooter.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: FEATURES.map(({ key, name, category, type, unit, min, max, text }) => ({
      name,
      external_id: ids.feature(key),
      category,
      type,
      ...(unit ? { unit } : {}),
      min,
      max,
      read_only: true,
      has_feedback: false,
      keep_history: !text,
    })),
  };
}

/** The states to publish for a scooter (values the cloud did not give are skipped). */
export function buildStates(gladys, scooter) {
  const ids = gladys.externalIds(DEVICE_TYPE, scooter.frameNo);
  return FEATURES.flatMap(({ key, read, text }) => {
    const value = read(scooter);
    if (value === null || value === undefined) {
      return [];
    }
    const id = ids.feature(key);
    return [
      text
        ? { device_feature_external_id: id, text: value }
        : { device_feature_external_id: id, state: value },
    ];
  });
}
