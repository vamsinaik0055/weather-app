import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

function setupBrowserEnv({ userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0', getBattery } = {}) {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      userAgent,
      language: 'en-US',
      ...(getBattery ? { getBattery } : {}),
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      screen: { width: 1920, height: 1080 },
      innerWidth: 1440,
    },
  });
}

describe('deviceDetector location and battery privacy helpers', () => {
  it('returns not_supported when navigator.getBattery is absent', async () => {
    setupBrowserEnv({ getBattery: undefined });
    const { getOptionalBatteryStatus } = await import('../src/utils/deviceDetector.js');
    const result = await getOptionalBatteryStatus();
    assert.equal(result.status, 'not_supported');
    assert.equal(result.supported, false);
    assert.equal(result.levelPercent, null);
  });

  it('returns supported reading with timestamp when navigator.getBattery resolves', async () => {
    setupBrowserEnv({
      getBattery: async () => ({ level: 0.72, charging: true }),
    });
    const { getOptionalBatteryStatus } = await import('../src/utils/deviceDetector.js');
    const result = await getOptionalBatteryStatus();
    assert.equal(result.status, 'supported');
    assert.equal(result.supported, true);
    assert.equal(result.levelPercent, 72);
    assert.equal(result.charging, true);
    assert.ok(result.updatedAt);
  });

  it('returns unavailable when navigator.getBattery rejects', async () => {
    setupBrowserEnv({
      getBattery: async () => {
        throw new Error('Blocked by browser policy');
      },
    });
    const { getOptionalBatteryStatus } = await import('../src/utils/deviceDetector.js');
    const result = await getOptionalBatteryStatus();
    assert.equal(result.status, 'unavailable');
    assert.equal(result.levelPercent, null);
  });

  it('includes locationDetails only when locationPermissionStatus is granted', async () => {
    setupBrowserEnv({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
    });
    const { collectPermittedDeviceInfo } = await import('../src/utils/deviceDetector.js');
    const loc = {
      latitude: 17.385,
      longitude: 78.486,
      address: 'Hyderabad, Telangana, India',
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India',
    };

    const grantedInfo = collectPermittedDeviceInfo('granted', {
      locationDetails: loc,
      batteryInfo: { status: 'supported', levelPercent: 80, charging: false, updatedAt: '2026-12-13T10:00:00.000Z' },
    });
    assert.equal(grantedInfo.deviceCategory, 'Mobile');
    assert.equal(grantedInfo.operatingSystem, 'Android');
    assert.deepEqual(grantedInfo.location, loc);
    assert.equal(grantedInfo.battery.levelPercent, 80);

    const deniedInfo = collectPermittedDeviceInfo('denied', {
      locationDetails: loc,
      batteryInfo: { status: 'not_supported', levelPercent: null, charging: null, updatedAt: '2026-12-13T10:00:00.000Z' },
    });
    assert.equal(deniedInfo.location, undefined);
    assert.equal(deniedInfo.locationPermissionStatus, 'denied');
    assert.equal(deniedInfo.battery.status, 'not_supported');

    const unavailableInfo = collectPermittedDeviceInfo('unavailable', { locationDetails: loc });
    assert.equal(unavailableInfo.location, undefined);
    assert.equal(unavailableInfo.locationPermissionStatus, 'unavailable');
  });

  it('collects only non-sensitive deviceCategory, browser, and permission flag in anonymous mode', async () => {
    setupBrowserEnv({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
      getBattery: async () => ({ level: 0.9, charging: true }),
    });
    const { collectAnonymousDeviceInfo } = await import('../src/utils/deviceDetector.js');
    const anonInfo = collectAnonymousDeviceInfo('granted');
    assert.deepEqual(anonInfo, {
      deviceCategory: 'Mobile',
      browser: 'Chrome',
      locationPermissionStatus: 'granted',
    });
    assert.equal(anonInfo.location, undefined);
    assert.equal(anonInfo.battery, undefined);
    assert.equal(anonInfo.screenResolution, undefined);
    assert.equal(anonInfo.operatingSystem, undefined);
    assert.equal(anonInfo.browserLanguage, undefined);
  });
});
