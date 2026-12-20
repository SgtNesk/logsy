'use strict';

function proofError(parcel, body, files) {
  const code = typeof body?.scanCode === 'string' ? body.scanCode.trim() : '';
  if (!code || ![parcel.code, parcel.numeroTracking].includes(code)) return 'Codice pacco errato';
  if (!files?.photo?.length || !files?.signature?.length) return 'Foto e firma obbligatorie';
  if (!Number.isFinite(Date.parse(body.parkedAt))) return 'Conferma parcheggio mancante';
  return null;
}
module.exports = { proofError };
