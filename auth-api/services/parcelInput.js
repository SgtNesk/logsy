'use strict';

const { WorkflowError, positive } = require('./routeWorkflow');
const required = [
  'description', 'senderName', 'senderPhone', 'senderAddress', 'senderCity',
  'senderProvince', 'senderZip', 'recipientName', 'recipientPhone', 'recipientAddress',
  'recipientCity', 'recipientProvince', 'recipientZip'
];

// Apply identical rules to single writes and CSV rows. Do not copy other fields.
function normalize(input, partial = false) {
  const values = {};
  for (const key of required) {
    if (partial && input[key] === undefined) continue;
    if (typeof input[key] !== 'string' || !input[key].trim())
      throw new WorkflowError(400, 'Campo mancante o non valido: ' + key);
    values[key] = input[key].trim();
  }
  if (!partial || input.weight !== undefined) {
    if (!['string', 'number'].includes(typeof input.weight) ||
        !Number.isFinite(Number(input.weight)) || Number(input.weight) <= 0)
      throw new WorkflowError(400, 'Inserisci un peso maggiore di zero.');
    values.weight = Number(input.weight);
  }
  if (!partial || input.quantity !== undefined)
    values.quantity = positive(input.quantity === undefined ? 1 : input.quantity, 'Numero di colli');
  return values;
}

function statusFilter(target) {
  if (target === 'ARCHIVED') throw new WorkflowError(400, "Usa la funzione di archiviazione.");
  return {
    status: {notIn: ['DELIVERED', 'RETURNED', 'ARCHIVED']},
    waybillId: target === 'PENDING' ? null : {not: null},
  };
}

module.exports = {normalize, statusFilter};
