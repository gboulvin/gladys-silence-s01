// -----------------------------------------------------------------------------
// Client of the Silence Connected cloud (the service behind the Silence app).
//
// There is no public documentation: the two calls below are the ones the
// official app makes (Firebase e-mail/password sign-in, then the scooter list),
// as reproduced by the community Home Assistant project "homeassistant-silence".
// The client is READ-ONLY: nothing here sends a command to the scooter.
//
// `fetch` is injected so the tests never touch the network.
// -----------------------------------------------------------------------------

const LOGIN_URL = 'https://www.googleapis.com/identitytoolkit/v3/relyingparty/verifyPassword';
const SCOOTERS_URL =
  'https://api.connectivity.silence.eco/api/v1/me/scooters?details=true&dynamic=true&pollIfNecessary=true';
const REQUEST_TIMEOUT_MS = 20_000;
// Renew the token a little before the end of its validity.
const TOKEN_MARGIN_MS = 60_000;

// `status` codes of the scooter, as reported by the cloud.
export const STATUS = {
  IDLE: 0,
  MOVING_NO_KEY: 1,
  CITY: 2,
  ECO: 3,
  SPORT: 4,
  BATTERY_OUT: 5,
  CHARGE: 6,
};

const STATUS_LABELS = {
  [STATUS.IDLE]: 'idle',
  [STATUS.MOVING_NO_KEY]: 'moving-no-key',
  [STATUS.CITY]: 'city',
  [STATUS.ECO]: 'eco',
  [STATUS.SPORT]: 'sport',
  [STATUS.BATTERY_OUT]: 'battery-out',
  [STATUS.CHARGE]: 'charge',
};

// The cloud sends booleans as booleans or as 'true' / 'false' strings.
const toBool = (value) => value === true || String(value).toLowerCase() === 'true';

const toNumber = (value) => {
  const n = Number(value);
  return value === null || value === undefined || value === '' || !Number.isFinite(n) ? null : n;
};

/**
 * Turn one raw scooter of the cloud into the flat shape the rest of the code
 * uses. Numbers the scooter does not report are `null`, never made up.
 */
export function normalizeScooter(raw) {
  const status = toNumber(raw.status);
  const running = [STATUS.CITY, STATUS.ECO, STATUS.SPORT, STATUS.BATTERY_OUT].includes(status);
  const location = raw.lastLocation ?? {};
  return {
    frameNo: String(raw.frameNo),
    name: raw.name ? String(raw.name) : `Silence ${raw.model ?? raw.frameNo}`,
    model: raw.model ?? null,
    status,
    statusLabel: STATUS_LABELS[status] ?? 'unknown',
    charging: toBool(raw.charging) || status === STATUS.CHARGE,
    alarm: toBool(raw.alarmActivated),
    batteryOut: toBool(raw.batteryOut),
    batterySoc: toNumber(raw.batterySoc),
    range: toNumber(raw.range),
    odometer: toNumber(raw.odometer),
    speed: toNumber(raw.velocity),
    // The temperatures are only meaningful while the scooter is on.
    batteryTemperature: running ? toNumber(raw.batteryTemperature) : null,
    latitude: toNumber(location.latitude),
    longitude: toNumber(location.longitude),
    lastReportTime: raw.lastReportTime ?? null,
  };
}

export class SilenceError extends Error {
  constructor(message, { auth = false } = {}) {
    super(message);
    this.name = 'SilenceError';
    this.auth = auth;
  }
}

/**
 * @param {{ username: string, password: string, apiKey: string, fetch?: typeof fetch }} options
 */
export function createSilenceClient({ username, password, apiKey, fetch: fetchImpl = fetch }) {
  let token = null;
  let tokenExpiresAt = 0;

  async function request(url, init) {
    try {
      return await fetchImpl(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (err) {
      // Never put the URL (it carries the API key) in the message.
      throw new SilenceError(`Silence cloud unreachable: ${err.name}`);
    }
  }

  async function login() {
    if (!username || !password || !apiKey) {
      throw new SilenceError('Missing e-mail, password or API key', { auth: true });
    }
    const response = await request(`${LOGIN_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: username, password, returnSecureToken: true }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.idToken) {
      throw new SilenceError(`Sign-in refused (${body.error?.message ?? response.status})`, {
        auth: true,
      });
    }
    token = body.idToken;
    tokenExpiresAt = Date.now() + (Number(body.expiresIn) || 3600) * 1000 - TOKEN_MARGIN_MS;
  }

  async function fetchScooters(retry = true) {
    if (!token || Date.now() >= tokenExpiresAt) {
      await login();
    }
    const response = await request(SCOOTERS_URL, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    });
    if ((response.status === 401 || response.status === 403) && retry) {
      token = null;
      return fetchScooters(false);
    }
    if (!response.ok) {
      throw new SilenceError(`Silence cloud answered ${response.status}`, {
        auth: response.status === 401 || response.status === 403,
      });
    }
    const body = await response.json().catch(() => null);
    if (!Array.isArray(body)) {
      throw new SilenceError('Unexpected answer from the Silence cloud');
    }
    return body.map(normalizeScooter);
  }

  return { listScooters: () => fetchScooters() };
}
