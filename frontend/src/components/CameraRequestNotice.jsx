import React, { useEffect, useRef } from 'react';
import { Camera, ShieldAlert, Square } from 'lucide-react';

/**
 * Transparent visitor-side camera request prompt and active session indicator.
 * Displays local preview only to the visitor; never captures or uploads images.
 */
export default function CameraRequestNotice({
  pendingRequest,
  isCameraActive,
  isProcessing,
  cameraNotice,
  localStream,
  onAccept,
  onDecline,
  onStopCamera,
  onDismissNotice,
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (localStream && isCameraActive) {
      videoEl.srcObject = localStream;
    } else {
      videoEl.srcObject = null;
    }
  }, [localStream, isCameraActive]);

  if (!pendingRequest && !isCameraActive && !cameraNotice) {
    return null;
  }

  return (
    <section className="glass-card camera-notice" aria-label="Camera access notification">
      {isCameraActive && (
        <div className="camera-notice__active-wrap">
          <div className="camera-notice__header">
            <span className="camera-live-pill" role="status">
              <span className="camera-live-dot" aria-hidden="true" />
              Camera Active
            </span>
            <span className="camera-notice__subtitle">
              Local preview only — Weather never records video, captures screenshots, or uploads
              images.
            </span>
          </div>

          <div className="camera-preview-row">
            <video
              ref={videoRef}
              className="camera-preview-video"
              autoPlay
              playsInline
              muted
              aria-label="Your local camera preview"
            />
            <div className="camera-preview-actions">
              <button
                type="button"
                className="btn-pill btn-pill--danger"
                onClick={() => onStopCamera('Camera stopped by you.')}
              >
                <Square size={14} aria-hidden="true" />
                <span>Stop Camera</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {!isCameraActive && pendingRequest && (
        <div className="camera-notice__prompt">
          <div className="consent-banner__body">
            <div className="consent-banner__title-row">
              <Camera size={18} color="#84EBFF" aria-hidden="true" />
              <strong>Camera Access Request</strong>
            </div>
            <p className="consent-banner__text">
              An administrator requested optional camera access for:{' '}
              <strong>{pendingRequest.reason}</strong>. Your browser will ask for camera
              permission only if you click Accept. No screenshots, recordings, or uploads are made,
              and you can stop the camera immediately at any time.
            </p>
          </div>
          <div className="consent-banner__actions">
            <button
              type="button"
              className="btn-pill"
              disabled={isProcessing}
              onClick={onDecline}
            >
              Decline
            </button>
            <button
              type="button"
              className="btn-pill btn-pill--primary"
              disabled={isProcessing}
              onClick={onAccept}
            >
              Accept
            </button>
          </div>
        </div>
      )}

      {!isCameraActive && !pendingRequest && cameraNotice && (
        <div className="inline-feedback" role="status" style={{ margin: 0 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            <ShieldAlert size={16} aria-hidden="true" />
            {cameraNotice}
          </span>
          <button
            type="button"
            className="inline-feedback__close"
            onClick={onDismissNotice}
          >
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
}
