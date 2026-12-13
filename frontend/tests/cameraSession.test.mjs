import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isCameraApiSupported, stopMediaStreamTracks } from '../src/hooks/useCameraSession.js';

describe('camera session helpers', () => {
  it('detects MediaDevices getUserMedia support accurately', () => {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {},
    });
    assert.equal(isCameraApiSupported(), false);

    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { mediaDevices: { getUserMedia: async () => ({}) } },
    });
    assert.equal(isCameraApiSupported(), true);
  });

  it('stops all active media stream tracks safely on Stop or leave', () => {
    let stoppedCount = 0;
    const mockStream = {
      getTracks: () => [
        { stop: () => { stoppedCount += 1; } },
        { stop: () => { stoppedCount += 1; } },
      ],
    };

    stopMediaStreamTracks(mockStream);
    assert.equal(stoppedCount, 2);

    // Never throws on null or non-stream inputs
    stopMediaStreamTracks(null);
    stopMediaStreamTracks({});
  });
});
