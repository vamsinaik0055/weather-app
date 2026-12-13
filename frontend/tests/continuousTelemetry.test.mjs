import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { watchBrowserCoordinates } from '../src/services/locationService.js';
import { getOptionalBatteryStatus, subscribeBatteryChanges } from '../src/utils/deviceDetector.js';
import { hasCoordsMoved } from '../src/hooks/useContinuousTelemetry.js';
import {
  formatBatteryDetails,
  formatGpsLocationDetails,
  formatIpLocationDetails,
} from '../src/utils/visitorFormatters.js';

describe('continuous GPS and battery telemetry helpers', () => {
  it('watches browser coordinates and clears watch immediately on stop', () => {
    let successCb = null;
    let errorCb = null;
    let clearedId = null;

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        geolocation: {
          watchPosition: (onOk, onErr) => {
            successCb = onOk;
            errorCb = onErr;
            return 42;
          },
          clearWatch: (id) => {
            clearedId = id;
          },
        },
      },
    });

    const received = [];
    const errors = [];
    const stop = watchBrowserCoordinates(
      (pos) => received.push(pos),
      (mapped) => errors.push(mapped)
    );

    successCb({
      coords: { latitude: 17.38504, longitude: 78.48667, accuracy: 12.6 },
      timestamp: 1734090000000,
    });
    assert.equal(received.length, 1);
    assert.equal(received[0].latitude, 17.38504);
    assert.equal(received[0].accuracyMeters, 13);

    errorCb({ code: 1 });
    assert.equal(errors[0].status, 'denied');

    stop();
    assert.equal(clearedId, 42);
  });

  it('subscribes to Battery Status levelchange and chargingchange listeners and detaches on stop', async () => {
    const listeners = {};
    const removed = [];
    const mockBattery = {
      level: 0.72,
      charging: false,
      addEventListener: (evt, fn) => {
        listeners[evt] = fn;
      },
      removeEventListener: (evt) => {
        removed.push(evt);
      },
    };

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        getBattery: async () => mockBattery,
      },
    });

    const updates = [];
    const stop = subscribeBatteryChanges((reading) => updates.push(reading));
    await new Promise((resolve) => setTimeout(resolve, 10));

    assert.equal(updates.length, 1);
    assert.equal(updates[0].status, 'supported');
    assert.equal(updates[0].levelPercent, 72);
    assert.equal(updates[0].charging, false);

    mockBattery.level = 0.75;
    mockBattery.charging = true;
    listeners.levelchange();
    listeners.chargingchange();

    assert.equal(updates.length, 3);
    assert.equal(updates[2].levelPercent, 75);
    assert.equal(updates[2].charging, true);

    stop();
    assert.deepEqual(removed, ['levelchange', 'chargingchange']);
  });

  it('detects meaningful GPS movement and accuracy improvements cleanly without false triggers', () => {
    const origin = { latitude: 17.385, longitude: 78.4867, accuracyMeters: 100 };
    assert.equal(hasCoordsMoved(null, origin), true);
    assert.equal(hasCoordsMoved(origin, { latitude: 17.38501, longitude: 78.48671, accuracyMeters: 95 }), false);
    assert.equal(hasCoordsMoved(origin, { latitude: 17.38501, longitude: 78.48671, accuracyMeters: 15 }), true);
    assert.equal(hasCoordsMoved(origin, { latitude: 17.386, longitude: 78.4867 }), true);
    assert.equal(hasCoordsMoved(origin, null), false);
  });

  it('guards getOptionalBatteryStatus with a timeout so hanging browsers fall back to unavailable', async () => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        getBattery: () => new Promise(() => {}),
      },
    });

    const result = await getOptionalBatteryStatus(20);
    assert.equal(result.status, 'unavailable');
    assert.equal(result.levelPercent, null);
    assert.equal(result.charging, null);
  });

  it('formats Battery, GPS Location, and IP Location sections cleanly for all availability states', () => {
    // 1. Anonymous visitor with GPS granted in browser but without detailed consent
    const anonGps = formatGpsLocationDetails({ locationPermissionStatus: 'granted', location: {} }, false);
    assert.equal(anonGps.collectionStatus, 'Consent required');
    assert.equal(anonGps.permissionLabel, 'Granted');
    assert.equal(anonGps.latitudeLabel, 'Consent required');
    assert.equal(anonGps.cityLabel, 'Consent required');

    const anonBat = formatBatteryDetails({ status: 'not_collected' }, false);
    assert.equal(anonBat.collectionStatus, 'Consent required');
    assert.equal(anonBat.statusLabel, 'Consent required');
    assert.equal(anonBat.percentLabel, 'Consent required');
    assert.equal(anonBat.timestampLabel, 'Not collected');

    // 2. Consented visitor waiting for readings, prompt, denied, unsupported, and provider unavailable
    const waitingBat = formatBatteryDetails({ status: 'not_collected' }, true);
    assert.equal(waitingBat.collectionStatus, 'Waiting for reading');
    assert.equal(waitingBat.statusLabel, 'Waiting for reading');

    const unsupportedBat = formatBatteryDetails({ status: 'not_supported', updatedAt: '2026-12-13T10:00:00Z' }, true);
    assert.equal(unsupportedBat.collectionStatus, 'Not supported');
    assert.equal(unsupportedBat.statusLabel, 'Not supported by browser');
    assert.equal(unsupportedBat.percentLabel, 'Not supported by browser');

    const supportedBat = formatBatteryDetails({ status: 'supported', levelPercent: 82, charging: true, updatedAt: '2026-12-13T10:00:00Z' }, true);
    assert.equal(supportedBat.collectionStatus, 'Successfully collected');
    assert.equal(supportedBat.percentLabel, '82%');
    assert.equal(supportedBat.chargingLabel, 'Charging');

    assert.equal(
      formatGpsLocationDetails({ locationPermissionStatus: 'prompt' }, true).collectionStatus,
      'Permission required'
    );
    assert.equal(
      formatGpsLocationDetails({ locationPermissionStatus: 'denied' }, true).collectionStatus,
      'Permission denied'
    );
    assert.equal(
      formatGpsLocationDetails({ locationPermissionStatus: 'unsupported' }, true).collectionStatus,
      'Not supported'
    );
    assert.equal(
      formatGpsLocationDetails({ locationPermissionStatus: 'granted', location: {} }, true).collectionStatus,
      'Waiting for reading'
    );
    const gpsOk = formatGpsLocationDetails(
      {
        locationPermissionStatus: 'granted',
        location: { latitude: 17.385, longitude: 78.4867, accuracyMeters: 15, city: 'Hyderabad', state: 'Telangana', country: 'India', updatedAt: '2026-12-13T10:00:00Z' },
      },
      true
    );
    assert.equal(gpsOk.collectionStatus, 'Successfully collected');

    const ipUnavail = formatIpLocationDetails({
      status: 'unavailable',
      source: 'Provider unavailable',
      updatedAt: '2026-12-13T10:00:00Z',
    });
    assert.equal(ipUnavail.collectionStatus, 'Provider unavailable');
    assert.equal(ipUnavail.cityLabel, 'Provider unavailable');
    assert.equal(ipUnavail.providerLabel, 'Provider unavailable');

    const ipOk = formatIpLocationDetails({
      status: 'resolved',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      source: 'ipwho.is',
      updatedAt: '2026-12-13T10:00:00Z',
    });
    assert.equal(ipOk.collectionStatus, 'Successfully collected');
    assert.equal(ipOk.cityLabel, 'Bengaluru');
    assert.equal(ipOk.providerLabel, 'ipwho.is');
  });
});
