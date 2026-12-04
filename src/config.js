// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. Defaults MUST stay consistent with the manifest defaults.
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {
  username: '',
  password: '',
  api_key: '',
  // Seconds between two reads of the cloud. Gladys polls at most once a
  // minute; slower intervals are applied by skipping polls (see fleet.js).
  poll_frequency: 300,
  // Battery level (%) under which the `battery_low` trigger fires.
  low_battery_threshold: 20,
};

/**
 * Merge the user config with the defaults and force the types.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const num = (key) => {
    const n = Number(raw[key] ?? DEFAULT_CONFIG[key]);
    return Number.isFinite(n) ? n : DEFAULT_CONFIG[key];
  };
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    username: String(raw.username ?? '').trim(),
    password: String(raw.password ?? ''),
    api_key: String(raw.api_key ?? '').trim(),
    poll_frequency: Math.max(60, num('poll_frequency')),
    low_battery_threshold: Math.min(100, Math.max(1, num('low_battery_threshold'))),
  };
}
