import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchVisitorCameraRequest, respondToCameraRequest } from '../services/cameraApi.js';

const POLL_INTERVAL_MS = 12000;

export function isCameraApiSupported() {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export function stopMediaStreamTracks(stream) {
  if (!stream || typeof stream.getTracks !== 'function') return;
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Ignore already-stopped track errors
    }
  }
}

/**
 * Manages transparent, consent-gated local camera sessions for a visitor.
 * - Never activates camera silently or in background tabs.
 * - Never captures screenshots, records video, or uploads images.
 * - Immediately stops all tracks on Stop Camera, tab hide, unmount, page leave, or admin stop.
 */
export function useCameraSession({ visitorId, analyticsDisabled }) {
  const [activeRequest, setActiveRequest] = useState(null);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraNotice, setCameraNotice] = useState('');
  const [localStream, setLocalStream] = useState(null);

  const streamRef = useRef(null);
  const activeReqRef = useRef(null);

  activeReqRef.current = activeRequest;

  const stopTracksLocally = useCallback(() => {
    if (streamRef.current) {
      stopMediaStreamTracks(streamRef.current);
      streamRef.current = null;
    }
    setLocalStream(null);
    setIsCameraActive(false);
  }, []);

  const stopCameraSession = useCallback(
    async (noticeMessage = 'Camera stopped.') => {
      const currentReq = activeReqRef.current;
      stopTracksLocally();
      setActiveRequest(null);
      if (noticeMessage) {
        setCameraNotice(noticeMessage);
      }

      if (currentReq?.requestId && visitorId) {
        await respondToCameraRequest(currentReq.requestId, {
          visitorId,
          action: 'stop',
        });
      }
    },
    [visitorId, stopTracksLocally]
  );

  // Poll strictly while visible & not opted out; shut down camera immediately if tab hidden
  useEffect(() => {
    if (!visitorId || analyticsDisabled) {
      stopTracksLocally();
      setActiveRequest(null);
      return;
    }

    let cancelled = false;

    const syncRequest = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      const serverReq = await fetchVisitorCameraRequest(visitorId);
      if (cancelled) return;

      if (!serverReq) {
        if (streamRef.current) {
          stopTracksLocally();
          setCameraNotice('Camera session ended.');
        }
        setActiveRequest(null);
        return;
      }

      if (streamRef.current && serverReq.status !== 'accepted') {
        stopTracksLocally();
        setCameraNotice('Camera session was ended.');
      }
      setActiveRequest(serverReq);
    };

    syncRequest();
    const intervalId = window.setInterval(syncRequest, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        if (streamRef.current) {
          stopCameraSession('Camera stopped automatically when leaving the active tab.');
        }
      } else {
        syncRequest();
      }
    };

    const handlePageLeave = () => {
      stopTracksLocally();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageLeave);
    window.addEventListener('beforeunload', handlePageLeave);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageLeave);
      window.removeEventListener('beforeunload', handlePageLeave);
      stopTracksLocally();
    };
  }, [visitorId, analyticsDisabled, stopTracksLocally, stopCameraSession]);

  const acceptCameraRequest = useCallback(async () => {
    if (!activeRequest?.requestId || !visitorId) return;
    if (document.visibilityState !== 'visible') return;

    setCameraNotice('');
    setIsProcessing(true);

    try {
      if (!isCameraApiSupported()) {
        await respondToCameraRequest(activeRequest.requestId, {
          visitorId,
          action: 'unsupported',
        });
        setActiveRequest(null);
        setCameraNotice('Camera access is not supported by your browser.');
        return;
      }

      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user' },
          audio: false,
        });
      } catch (err) {
        const isDenied =
          err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
        await respondToCameraRequest(activeRequest.requestId, {
          visitorId,
          action: isDenied ? 'permission_denied' : 'unsupported',
        });
        setActiveRequest(null);
        setCameraNotice(
          isDenied
            ? 'Camera permission was denied in your browser settings.'
            : 'Camera hardware is unavailable on this device.'
        );
        return;
      }

      const res = await respondToCameraRequest(activeRequest.requestId, {
        visitorId,
        action: 'accept',
      });

      if (!res.ok) {
        stopMediaStreamTracks(stream);
        setActiveRequest(null);
        setCameraNotice(res.data?.message || 'Camera request is no longer active.');
        return;
      }

      streamRef.current = stream;
      setLocalStream(stream);
      setIsCameraActive(true);
      setActiveRequest((prev) => (prev ? { ...prev, status: 'accepted' } : null));
    } finally {
      setIsProcessing(false);
    }
  }, [activeRequest, visitorId]);

  const declineCameraRequest = useCallback(async () => {
    if (!activeRequest?.requestId || !visitorId) return;
    setIsProcessing(true);
    try {
      stopTracksLocally();
      await respondToCameraRequest(activeRequest.requestId, {
        visitorId,
        action: 'decline',
      });
      setActiveRequest(null);
      setCameraNotice('Camera request declined.');
    } finally {
      setIsProcessing(false);
    }
  }, [activeRequest, visitorId, stopTracksLocally]);

  return {
    pendingRequest: activeRequest?.status === 'pending' ? activeRequest : null,
    isCameraActive,
    isProcessing,
    cameraNotice,
    localStream,
    acceptCameraRequest,
    declineCameraRequest,
    stopCameraSession,
    dismissCameraNotice: () => setCameraNotice(''),
  };
}
