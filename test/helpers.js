// Raw scooter as the Silence cloud sends it, with overrides.
export const rawScooter = (overrides = {}) => ({
  frameNo: 'VIN123',
  name: 'My S01',
  model: 'S01',
  status: 0,
  charging: false,
  alarmActivated: 'false',
  batteryOut: false,
  batterySoc: 80,
  range: 90,
  odometer: 1234,
  velocity: 0,
  batteryTemperature: 20,
  lastLocation: { latitude: 48.85, longitude: 2.35 },
  lastReportTime: '2026-01-01T10:00:00Z',
  ...overrides,
});

// A fleet client whose cloud answer the test controls.
export const fakeClientFactory = (state) => () => ({
  listScooters: async () => {
    if (state.error) throw state.error;
    const { normalizeScooter } = await import('../src/silence.js');
    return state.raw.map(normalizeScooter);
  },
});
