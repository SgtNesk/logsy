/**
 * Tracking Number Utilities
 * Formato: IT{zero-padded id a 13 cifre}IT  (compatibile GS1-128)
 * Esempio: IT0040000000040IT
 */

const COUNTRY_PREFIX = 'IT';

/**
 * Genera numero tracking da ID pacco
 * @param {number} parcelId
 * @returns {string}
 */
function generateTrackingNumber(parcelId) {
  const padded = String(parcelId).padStart(13, '0');
  return `${COUNTRY_PREFIX}${padded}${COUNTRY_PREFIX}`;
}

/**
 * Genera codice pacco PKG-{n}
 */
function generateParcelCode(parcelId) {
  return `PKG-${String(parcelId).padStart(6, '0')}`;
}

/**
 * Genera ordine ID ORD-{n}
 */
function generateOrderId(parcelId) {
  return `ORD-${String(parcelId).padStart(6, '0')}`;
}

/**
 * Crea QR payload minimale (non contiene dati personali in chiaro)
 */
function buildQrPayload(parcel) {
  return JSON.stringify({
    tracking: parcel.numeroTracking,
    order: parcel.ordineId || parcel.code,
    pkg: parcel.code,
    from: `${parcel.senderZip} ${parcel.senderCity}`,
    to: `${parcel.recipientZip} ${parcel.recipientCity}`,
    weight: `${parcel.weight} ${parcel.unitaPeso}`,
    delivery: parcel.dataConsegnaStimata
      ? new Date(parcel.dataConsegnaStimata).toISOString().split('T')[0]
      : null,
  });
}

module.exports = { generateTrackingNumber, generateParcelCode, generateOrderId, buildQrPayload };
