/**
 * Pure Admin Visitor Details formatters distinguishing exact availability,
 * permission, support, consent, pending, and provider failure reasons.
 */

export function formatVisitorTimestamp(isoString, emptyLabel = '--') {
  if (!isoString) return emptyLabel;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return emptyLabel;
  return d.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatLocationStatusText(status) {
  const map = {
    granted: 'Granted',
    denied: 'Permission denied',
    unavailable: 'Provider unavailable',
    timeout: 'Provider unavailable',
    unsupported: 'Not supported',
    prompt: 'Permission required',
    unknown: 'Not collected',
  };
  return map[status] || 'Not collected';
}

export function isConsentedVisitor(visitor, consentRecords = []) {
  return (
    visitor?.collectionMode === 'consented' ||
    consentRecords.some((rec) => rec.consentStatus === 'granted')
  );
}

export function formatDetailedField(value, hasConsent, fallbackIfUnknown = 'Not exposed by browser') {
  if (!hasConsent) {
    if (!value || value === 'Not collected' || value === 'Unknown' || value === 'Not supported') {
      return 'Consent required';
    }
  }
  if (!value || value === 'Not collected') {
    return hasConsent ? 'Waiting for reading' : 'Consent required';
  }
  if (value === 'Unknown') return fallbackIfUnknown;
  if (value === 'Not supported') return 'Not supported';
  if (value === 'Unavailable') return 'Provider unavailable';
  return value;
}

export function formatBatteryDetails(battery, hasConsent) {
  if (!hasConsent && (!battery || battery.status === 'not_collected' || battery.status === 'unavailable')) {
    return {
      collectionStatus: 'Consent required',
      statusLabel: 'Consent required',
      percentLabel: 'Consent required',
      chargingLabel: 'Consent required',
      timestampLabel: 'Not collected',
    };
  }
  if (!battery || battery.status === 'not_collected') {
    return {
      collectionStatus: 'Waiting for reading',
      statusLabel: 'Waiting for reading',
      percentLabel: 'Waiting for reading',
      chargingLabel: 'Waiting for reading',
      timestampLabel: 'Waiting for reading',
    };
  }
  if (battery.status === 'not_supported') {
    return {
      collectionStatus: 'Not supported',
      statusLabel: 'Not supported by browser',
      percentLabel: 'Not supported by browser',
      chargingLabel: 'Not supported by browser',
      timestampLabel: battery.updatedAt
        ? formatVisitorTimestamp(battery.updatedAt)
        : 'Not supported',
    };
  }
  if (battery.status === 'unavailable') {
    return {
      collectionStatus: 'Provider unavailable',
      statusLabel: 'Provider unavailable',
      percentLabel: 'Not collected',
      chargingLabel: 'Not collected',
      timestampLabel: battery.updatedAt
        ? formatVisitorTimestamp(battery.updatedAt)
        : 'Not collected',
    };
  }
  const hasReading = typeof battery.levelPercent === 'number';
  return {
    collectionStatus: hasReading ? 'Successfully collected' : 'Waiting for reading',
    statusLabel: 'Supported',
    percentLabel: hasReading ? `${battery.levelPercent}%` : 'Waiting for reading',
    chargingLabel:
      typeof battery.charging === 'boolean'
        ? battery.charging
          ? 'Charging'
          : 'Not charging'
        : 'Waiting for reading',
    timestampLabel: battery.updatedAt
      ? formatVisitorTimestamp(battery.updatedAt)
      : 'Waiting for reading',
  };
}

export function formatGpsLocationDetails(visitor, hasConsent) {
  const perm = visitor?.locationPermissionStatus || 'unknown';
  const loc = visitor?.location || {};
  const hasCoordinates =
    perm === 'granted' &&
    typeof loc.latitude === 'number' &&
    typeof loc.longitude === 'number';

  let fallbackReason = 'Not collected';
  if (perm === 'denied') {
    fallbackReason = 'Permission denied';
  } else if (perm === 'unsupported') {
    fallbackReason = 'Not supported';
  } else if (perm === 'prompt') {
    fallbackReason = 'Permission required';
  } else if (!hasConsent) {
    fallbackReason = 'Consent required';
  } else if (perm === 'granted') {
    fallbackReason = 'Waiting for reading';
  } else if (perm === 'unavailable' || perm === 'timeout') {
    fallbackReason = 'Provider unavailable';
  }

  return {
    hasCoordinates,
    collectionStatus: hasCoordinates ? 'Successfully collected' : fallbackReason,
    permissionLabel: formatLocationStatusText(perm),
    latitudeLabel: hasCoordinates ? String(loc.latitude) : fallbackReason,
    longitudeLabel: hasCoordinates ? String(loc.longitude) : fallbackReason,
    accuracyLabel: hasCoordinates
      ? typeof loc.accuracyMeters === 'number'
        ? `${loc.accuracyMeters} m`
        : 'Not collected'
      : fallbackReason,
    cityLabel: hasCoordinates ? loc.city || 'Provider unavailable' : fallbackReason,
    stateLabel: hasCoordinates ? loc.state || 'Provider unavailable' : fallbackReason,
    countryLabel: hasCoordinates ? loc.country || 'Provider unavailable' : fallbackReason,
    addressLabel: hasCoordinates ? loc.address || 'Not collected' : fallbackReason,
    timestampLabel: hasCoordinates
      ? formatVisitorTimestamp(loc.updatedAt, 'Waiting for reading')
      : fallbackReason,
  };
}

export function formatIpLocationDetails(ipLocation, consentRecords = []) {
  const latestConsent = consentRecords[0]?.consentStatus;
  if (!ipLocation || ipLocation.status === 'not_collected') {
    const emptyReason =
      latestConsent === 'declined' || latestConsent === 'withdrawn'
        ? 'Consent required'
        : 'Not collected';
    return {
      collectionStatus: emptyReason,
      cityLabel: emptyReason,
      stateLabel: emptyReason,
      countryLabel: emptyReason,
      providerLabel: emptyReason,
      timestampLabel: emptyReason,
    };
  }
  if (ipLocation.status === 'unavailable') {
    const providerReason =
      !ipLocation.source || ipLocation.source === 'Unavailable'
        ? 'Provider unavailable'
        : ipLocation.source;
    return {
      collectionStatus: 'Provider unavailable',
      cityLabel: 'Provider unavailable',
      stateLabel: 'Provider unavailable',
      countryLabel: 'Provider unavailable',
      providerLabel: providerReason,
      timestampLabel: ipLocation.updatedAt
        ? formatVisitorTimestamp(ipLocation.updatedAt)
        : 'Not collected',
    };
  }
  return {
    collectionStatus: 'Successfully collected',
    cityLabel: ipLocation.city || 'Provider unavailable',
    stateLabel: ipLocation.state || 'Provider unavailable',
    countryLabel: ipLocation.country || 'Provider unavailable',
    providerLabel: ipLocation.source || 'Provider unavailable',
    timestampLabel: ipLocation.updatedAt
      ? formatVisitorTimestamp(ipLocation.updatedAt)
      : 'Waiting for reading',
  };
}
