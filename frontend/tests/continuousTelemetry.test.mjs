import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { watchBrowserCoordinates } from '../src/services/locationService.js';
import { subscribeBatteryChanges } from '../src/utils/deviceDetector.js';
import { hasCoordsMoved } from '../src/hooks/useContinuousTelemetry.js';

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

  it('detects meaningful GPS movement thresholds cleanly without false triggers', () => {
    const origin = { latitude: 17.385, longitude: 78.4867 };
    assert.equal(hasCoordsMoved(null, origin), true);
    assert.equal(hasCoordsMoved(origin, { latitude: 17.38501, longitude: 78.48671 }), false);
    assert.equal(hasCoordsMoved(origin, { latitude: 17.386, longitude: 78.4867 }), true);
    assert.equal(hasCoordsMoved(origin, null), false);
  });
});
