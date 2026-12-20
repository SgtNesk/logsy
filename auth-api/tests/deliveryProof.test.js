const test = require('node:test');
const assert = require('node:assert/strict');
const { proofError } = require('../lib/deliveryProof');
const parcel = {code:'A',numeroTracking:'B'};
const body = {scanCode:'A',parkedAt:new Date().toISOString()};
const files = {photo:[{}],signature:[{}]};
for (const scanCode of ['A','B','C','',null]) test('codice '+scanCode,()=>{
  assert.equal(!proofError(parcel,{...body,scanCode},files), ['A','B'].includes(scanCode));
});
for (const field of ['photo','signature']) test('manca '+field,()=>{
  assert.ok(proofError(parcel,body,{...files,[field]:[]}));
});
test('manca parcheggio',()=>assert.ok(proofError(parcel,{scanCode:'A'},files)));
