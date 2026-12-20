'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const flow = require('../services/routeWorkflow');
const {normalize} = require('../services/parcelInput');

test('strict IDs and bounded selections', () => {
  for (const x of [[],[true], ['1a'],[0],['1',1],[2147483648],Array(1001).fill(1)])
    assert.throws(() => flow.idsOf(x), {status:400});
  assert.deepEqual(flow.idsOf(['8', 3]), [8,3]);
});
test('bound page sizes and reject invalid offsets', () => {
  assert.deepEqual(flow.paging({limit:300},20,50),{limit:50,page:1});
  for (const page of [0,'',-1,2147483647]) assert.throws(()=>flow.paging({page},20,50), {status:400});
});
test('transit requires a driver and a valid state', async () => {
  await assert.rejects(flow.validateChange(null,{status:'assigned'},'in_transit'),{status:409});
  await assert.rejects(flow.validateChange(null,{status:'planned'},'completed'),{status:400});
  await flow.validateChange(null,{status:'assigned',driverId:7},'in_transit');
});
test('an empty route cannot be closed', async () => {
  await assert.rejects(flow.validateChange({parcel:{count:async()=>0}},
    {status:'in_transit',waybills:[]},'completed'), {status:409});
});
test('do not detach parcels with an outcome', async () => {
  const tx={parcel:{count:async()=>2,updateMany:async()=>({count:1})}};
  await assert.rejects(flow.detach(tx,{waybills:[{id:2}]}),{status:409});
});
test('numeric input is validated in full and not truncated', () => {
  for (const value of [{weight:0},{weight:'1abc'},{weight:true},{quantity:0},{quantity:2.5},{description:' '}])
    assert.throws(()=>normalize(value,true),{status:400});
  assert.deepEqual(normalize({weight:'2.5',quantity:'2'},true),{weight:2.5,quantity:2});
});
