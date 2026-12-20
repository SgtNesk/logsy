'use strict';

const { randomUUID } = require('node:crypto');
const editable = ['planned', 'assigned'];
const resolved = ['DELIVERED', 'RETURNED', 'ARCHIVED'];
const transitions = {
  planned: ['assigned', 'cancelled'], assigned: ['in_transit', 'cancelled'],
  in_transit: ['completed', 'cancelled'], completed: [], cancelled: ['planned']
};

class WorkflowError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function positive(value, name = 'ID') {
  if (!['string', 'number'].includes(typeof value) || !/^[1-9][0-9]*$/.test(String(value))
    || Number(value) > 2147483647) throw new WorkflowError(400, name + ' non valido');
  return Number(value);
}

function idsOf(input) {
  if (!Array.isArray(input) || !input.length || input.length > 1000)
    throw new WorkflowError(400, 'Seleziona da 1 a 1000 pacchi');
  const ids = input.map(v => positive(v, 'ID pacco'));
  if (new Set(ids).size !== ids.length) throw new WorkflowError(400, 'Pacchi duplicati nella selezione');
  return ids;
}

function paging(query, fallback, max) {
  const page = positive(query.page ?? 1, 'Pagina');
  const limit = Math.min(max, positive(query.limit ?? fallback, 'Limite'));
  if ((page - 1) * limit > 2147483647) throw new WorkflowError(400, 'Pagina fuori intervallo');
  return { page, limit };
}

function transaction(prisma, run) {
  return prisma.$transaction(run, { isolationLevel: 'Serializable' });
}

function respond(res, error) {
  if (error instanceof WorkflowError) {
    res.status(error.status).json({error: error.message});
    return true;
  }
  if (error.code === 'P2034' || error.code === 'P2025') {
    res.status(409).json({error: 'Dati modificati nel frattempo. Aggiorna la rotta e riprova.'});
    return true;
  }
  return false;
}

async function loadRoute(tx, id, allowed = editable) {
  const route = await tx.route.findUnique({where:{id},include:{waybills:{orderBy:{id:'asc'}}}});
  if (!route) throw new WorkflowError(404, 'Rotta non trovata');
  if (allowed && !allowed.includes(route.status)) throw new WorkflowError(409, 'Lo stato della rotta non consente questa modifica.');
  return route;
}

const available = { status:'PENDING', waybillId:null, deliveredAt:null };

async function attach(tx, route, ids, userId) {
  const waybill = route.waybills[0] || await tx.waybill.create({
    data:{routeId:route.id, userId, code:'WBL-' + route.id + '-' + randomUUID()}
  });
  const result = await tx.parcel.updateMany({
    where:{id:{in:ids}, ...available},
    data:{waybillId:waybill.id, status:'ASSIGNED', routeOrder:null}
  });
  if (result.count !== ids.length) throw new WorkflowError(409,
    'Uno o più pacchi non sono disponibili. Nessuna assegnazione eseguita. Aggiorna la selezione.');
  return waybill;
}

async function detach(tx, route, parcelId) {
  const where = {waybillId:{in:route.waybills.map(w=>w.id)}, ...(parcelId ? {id:parcelId} : {})};
  const count = await tx.parcel.count({where});
  if (parcelId && !count) throw new WorkflowError(404,'Pacco non trovato nella rotta');
  const result = await tx.parcel.updateMany({
    where:{...where,status:{in:['ASSIGNED','PENDING']},deliveredAt:null},
    data:{waybillId:null,status:'PENDING',routeOrder:null}
  });
  if (count !== result.count) throw new WorkflowError(409,'La rotta contiene pacchi già lavorati. Storico conservato.');
}

async function validateChange(tx, route, status) {
  if (status === undefined || status === route.status) return;
  if (typeof status !== 'string' || !transitions[route.status]?.includes(status))
    throw new WorkflowError(400,'Passaggio di stato non consentito');
  if (['assigned','in_transit'].includes(status) && !route.driverId)
    throw new WorkflowError(409,'Assegna prima un autista alla rotta.');
  if (status === 'completed') {
    const where = {waybillId:{in:route.waybills.map(w=>w.id)}};
    if (!await tx.parcel.count({where})) throw new WorkflowError(409,'La rotta è vuota.');
    const open = await tx.parcel.count({where:{...where,status:{notIn:resolved}}});
    if (open) throw new WorkflowError(409,'Rotta ancora aperta. Pacchi senza esito finale: ' + open + '. Verifica consegne e resi.');
  }
}
module.exports = { positive, paging, idsOf, respond, transaction, loadRoute, attach, detach, validateChange, available, WorkflowError };
