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
  it('returns not_supported with check timestamp when navigator.getBattery is absent', async () => {
    setupBrowserEnv({ getBattery: undefined });
    const { getOptionalBatteryStatus } = await import('../src/utils/deviceDetector.js');
    const result = await getOptionalBatteryStatus();
    assert.equal(result.status, 'not_supported');
    assert.equal(result.supported, false);
    assert.equal(result.levelPercent, null);
    assert.ok(result.updatedAt);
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

  it('returns unavailable with check timestamp when navigator.getBattery rejects', async () => {
    setupBrowserEnv({
      getBattery: async () => {
        throw new Error('Blocked by browser policy');
      },
    });
    const { getOptionalBatteryStatus } = await import('../src/utils/deviceDetector.js');
    const result = await getOptionalBatteryStatus();
    assert.equal(result.status, 'unavailable');
    assert.equal(result.levelPercent, null);
    assert.ok(result.updatedAt);
  });

  it('detects browser name, version, OS across platforms, screen resolution, and language cleanly', async () => {
    const { estimateBrowserInfo, estimateOperatingSystem, estimateDeviceCategory } = await import(
      '../src/utils/deviceDetector.js'
    );

    assert.deepEqual(
      estimateBrowserInfo('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36'),
      { name: 'Chrome', version: '131.0.0.0' }
    );
    assert.deepEqual(
      estimateBrowserInfo('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/131.0.2903.51'),
      { name: 'Edge', version: '131.0.2903.51' }
    );
    assert.deepEqual(
      estimateBrowserInfo('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'),
      { name: 'Firefox', version: '133.0' }
    );
    assert.deepEqual(
      estimateBrowserInfo(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15'
      ),
      { name: 'Safari', version: '18.2' }
    );

    assert.equal(estimateOperatingSystem('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'Windows');
    assert.equal(estimateOperatingSystem('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), 'Android');
    assert.equal(estimateOperatingSystem('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)'), 'iOS');
    assert.equal(
      estimateOperatingSystem('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', { maxTouchPoints: 5 }),
      'iOS'
    );
    assert.equal(estimateOperatingSystem('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), 'macOS');
    assert.equal(estimateOperatingSystem('Mozilla/5.0 (X11; Linux x86_64)'), 'Linux');
    assert.equal(estimateOperatingSystem('', { platformHint: 'Windows' }), 'Windows');
    assert.equal(estimateOperatingSystem(''), 'Unknown');
    assert.equal(
      estimateDeviceCategory('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, 1024),
      'Tablet'
    );
  });

  it('includes locationDetails only when locationPermissionStatus is granted', async () => {
    setupBrowserEnv({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36',
    });
    const { collectPermittedDeviceInfo } = await import('../src/utils/deviceDetector.js');
    const loc = {
      latitude: 17.385,
      longitude: 78.486,
      accuracyMeters: 24,
      address: 'Hyderabad, Telangana, India',
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India',
      updatedAt: '2026-12-13T10:00:00.000Z',
    };

    const grantedInfo = collectPermittedDeviceInfo('granted', {
      locationDetails: loc,
      batteryInfo: { status: 'supported', levelPercent: 80, charging: false, updatedAt: '2026-12-13T10:00:00.000Z' },
    });
    assert.equal(grantedInfo.deviceCategory, 'Mobile');
    assert.equal(grantedInfo.browser, 'Chrome');
    assert.equal(grantedInfo.browserVersion, '130.0.0.0');
    assert.equal(grantedInfo.operatingSystem, 'Android');
    assert.equal(grantedInfo.screenResolution, '1920x1080');
    assert.equal(grantedInfo.browserLanguage, 'en-US');
    assert.ok(grantedInfo.deviceReadingAt);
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

  it('captures accuracyMeters/timestamp and falls back from high-accuracy timeout cleanly', async () => {
    let calls = 0;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        geolocation: {
          getCurrentPosition(success, error, opts) {
            calls += 1;
            if (calls === 1 && opts.enableHighAccuracy) {
              error({ code: 3 });
              return;
            }
            success({
              coords: { latitude: 17.441, longitude: 78.391, accuracy: 22.6 },
              timestamp: 1797160000000,
            });
          },
        },
      },
    });
    const { requestBrowserCoordinates } = await import('../src/services/locationService.js');
    const coords = await requestBrowserCoordinates();
    assert.equal(calls, 2);
    assert.equal(coords.latitude, 17.441);
    assert.equal(coords.longitude, 78.391);
    assert.equal(coords.accuracyMeters, 23);
    assert.equal(coords.timestamp, new Date(1797160000000).toISOString());

    // Never retry PERMISSION_DENIED (code 1)
    let deniedCalls = 0;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        geolocation: {
          getCurrentPosition(_s, error) {
            deniedCalls += 1;
            error({ code: 1 });
          },
        },
      },
    });
    await assert.rejects(() => requestBrowserCoordinates(), (err) => err.code === 1);
    assert.equal(deniedCalls, 1);
  });
});
