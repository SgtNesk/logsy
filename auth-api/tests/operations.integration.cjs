'use strict';
// Run only against an empty, migrated, disposable PostgreSQL database.
// Start the matching API locally with its own Redis and SMTP disabled.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const {randomUUID} = require('node:crypto');
const assert = require('node:assert/strict');

async function run(db) {
  const url = new URL(process.env.DATABASE_URL);
  const local = ['127.0.0.1', 'localhost'];
  assert(local.includes(url.hostname) && /^\/logsy_test_[a-z0-9_]+$/.test(url.pathname));
  assert.equal(await db.user.count(), 0, 'Use a fresh disposable database');
  const root = 'http://127.0.0.1:' + Number(process.env.PORT || 3000);
  assert.equal((await (await fetch(root + '/health')).json()).email, 'not configured');
  const password = 'Test-' + randomUUID() + 'X2';
  const hash = await bcrypt.hash(password, 8);
  const users = [];
  for (const [i,name] of ['Admin','Driver','Driver'].entries()) {
    const email = 'lab'+i+'@example.com';
    const u = await db.user.create({data:{email, name:'Demo', surname:'Laboratorio', password:hash,
      role:{connectOrCreate:{where:{name},create:{name}}}}});
    const login = await fetch(root+'/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email,password})});
    assert.equal(login.status,200,'login');
    const {token} = await login.json();
    assert(token);
    users.push({id:u.id, token});
  }
  const [admin, driver, second] = users;
  const {csrfToken} = await (await fetch(root+'/api/auth/csrf-token')).json();
  async function call(path,method='GET',body,user=admin){
    const res = await fetch(root+'/api/'+path,{method,headers:{
      'Content-Type':'application/json','Authorization':'Bearer '+user.token,'X-CSRF-Token':csrfToken
    },body:body && JSON.stringify(body)});
    const data = await res.json();
    return {status:res.status,data};
  }
  const details = {description:'Test',weight:1,recipientName:'Cliente Test',recipientAddress:'Via Prova 8',
    recipientCity:'Milano',recipientPhone:'00000000',recipientProvince:'MI',recipientZip:'20100',
    senderName:'Magazzino',senderAddress:'Via Prova 1',senderCity:'Milano',senderPhone:'00000000',
    senderProvince:'MI',senderZip:'20100'};
  const pack = (code,status='PENDING',more={}) => db.parcel.create({data:{...details,code,status,...more}});
  const parcel = (id) => db.parcel.findUnique({where:{id}});
  const route = (id) => db.route.findUnique({where:{id}});
  const create = (ids, name='Milano', who=driver) => call('routes/create','POST',{name,parcelIds:ids,driverId:who.id});
  const checks=[];
  function check(name,actual,expected){
    let ok=true;try{assert.deepEqual(actual,expected)}catch{ok=false}
    checks.push({name,ok,actual,expected});
    console.log(ok?'PASS':'FAIL', name, JSON.stringify(actual));
  }
  const a=await pack('A'), b=await pack('B'), c=await pack('C'), d=await pack('D');
  const e=await pack('E'), f=await pack('F'), g=await pack('G');
  const prior=await pack('H','DELIVERED',{deliveredAt:new Date()});
  const r=await create([a.id,b.id]);
  check('route creation',r.status,201);
  const rid=r.data.id;
  const get=()=>call('routes/'+rid);
  const add=ids=>call('routes/'+rid+'/parcels','POST',{parcelIds:ids});
  const close=id=>call('routes/'+id,'PATCH',{status:'completed'});
  const before=await get();
  check('unknown parcel status', (await call('parcels?status=REGISTERED')).status,400);
  check('invalid page', (await call('parcels?page=abc')).status,400);
  check('legacy route sort', (await call('routes?sortBy=createdAt')).status,200);
  check('read route',before.data.waybills[0].parcels.length,2);
  const removed=await call('routes/'+rid+'/parcels/'+a.id,'DELETE');
  const free=await parcel(a.id);
  check('remove to warehouse',[removed.status,free.status,free.waybillId===null],[200,'PENDING',true]);
  check('fresh detail after removal',(await get()).data.waybills[0].parcels.length,1);
  check('add available parcel',(await add([c.id])).data.assigned,1);
  const collision=await add([b.id,d.id]);
  check('no partial assignment',[collision.status,(await parcel(d.id)).status],[409,'PENDING']);
  check('duplicate ids',(await add([e.id,e.id])).status,400);
  const count=await db.route.count();
  const bad=await create([f.id,999999]);
  check('missing parcel rolls back',[bad.status,await db.route.count()-count,(await parcel(f.id)).status],[409,0,'PENDING']);
  check('do not reuse delivered parcel',(await create([prior.id])).status,409);
  const secondRoute=await create([g.id],'Como',second);
  check('separate route',secondRoute.status,201);
  const mine=async user=>(await call('parcels/my-deliveries','GET',null,user)).data.parcels.map(p=>p.id);
  check('first driver own list',(await mine(driver)).includes(b.id),true);
  const mine2=await mine(second);
  check('second driver own list',[mine2.includes(g.id),mine2.includes(b.id)],[true,false]);
  const start=await call('routes/'+rid,'PATCH',{status:'in_transit'});
  check('start route',start.status,200);
  check('prevent premature closure',(await close(rid)).status,409);
  check('keep pending outcomes',(await parcel(b.id)).status,'ASSIGNED');
  const r3=await db.route.create({data:{name:'Resi',departure_time:new Date(),arrival_time:new Date(),
    driverId:driver.id,status:'in_transit',waybills:{create:{userId:admin.id,code:'W3'}}},include:{waybills:true}});
  const waybillId=r3.waybills[0].id;
  const ret=await pack('RESO','RETURNED',{waybillId});
  const good=await pack('OK','DELIVERED',{waybillId,deliveredAt:new Date()});
  const closed=await close(r3.id);
  check('close resolved route',closed.status,200);
  check('returned stays returned',[(await parcel(ret.id)).status,(await parcel(ret.id)).deliveredAt],['RETURNED',null]);
  check('preserve delivery timestamp',(await parcel(good.id)).deliveredAt?.getTime(),good.deliveredAt.getTime());
  check('protect closed history',(await call('routes/'+r3.id,'DELETE')).status,409);
  check('protect against reassignment',(await create([g.id])).status,409);
  const x=await pack('COMPETE');
  const outcomes=await Promise.all([create([x.id],'Parallel A'),create([x.id],'Parallel B')]);
  check('concurrent assignment',outcomes.map(r=>r.status).sort(),[201,409]);
  check('one route committed',await db.route.count({where:{name:{startsWith:'Parallel '}}}),1);
  check('unresolved route stays open',(await route(rid)).status,'in_transit');
  const flow=await pack('FLOW','ASSIGNED',{waybillId:r.data.waybills[0].id});
  const statuses=[];
  for(const status of ['PICKED_UP','IN_TRANSIT','FAILED','RETURNED']){
    const result=await call('parcels/'+flow.id+'/status','PATCH',{status},driver);
    statuses.push([result.status,(await parcel(flow.id)).status]);
  }
  check('driver returns failed parcel',statuses, ['PICKED_UP','IN_TRANSIT','FAILED','RETURNED'].map(x=>[200,x]));
  check('return cannot be reversed by removal',(await call('routes/'+rid+'/parcels/'+flow.id,'DELETE')).status,409);
  if (process.argv.includes('--extended')) {
    check('legacy invalid status',(await call('my-deliveries?status=REGISTERED','GET',null,driver)).status,400);
    const pendingReturn=await pack('BACK','FAILED',{waybillId:r.data.waybills[0].id});
    const active=await call('my-deliveries?active=true','GET',null,driver);
    check('failed delivery still needs a return',active.data.parcels?.some(p=>p.id===pendingReturn.id),true);
    check('different driver cannot read route',(await call('routes/'+rid,'GET',null,second)).status,404);
    check('different driver cannot read parcel',(await call('parcels/'+b.id,'GET',null,second)).status,404);
    check('driver cannot change route',(await call('routes/'+rid,'PATCH',{status:'completed'},driver)).status,403);
    check('reject a reversed time range',(await call('routes/'+rid,'PATCH',{
      departure_time:'2026-01-03T08:00:00Z',arrival_time:'2026-01-03T07:00:00Z'})).status,400);
    check('cannot edit completed route',(await call('routes/'+r3.id,'PATCH',{origin:'X'})).status,409);
    check('cannot reopen returned parcel',(await call('parcels/'+ret.id+'/status','PATCH',{status:'PENDING'})).status,409);
    check('cannot delete delivered parcel',(await call('parcels/'+good.id,'DELETE')).status,409);
    check('cannot delete parcel assigned to route',(await call('parcels/'+g.id,'DELETE')).status,409);
    const rejected=await call('parcels/bulk-status','PATCH',{parcelIds:[g.id,good.id],status:'PICKED_UP'});
    check('bulk status rollback',[rejected.status,(await parcel(g.id)).status],[409,'ASSIGNED']);
    check('cannot assign without waybill',(await call('parcels/'+d.id+'/status','PATCH',{status:'ASSIGNED'})).status,409);
    check('reject incomplete parcel',(await call('parcels','POST',{weight:1})).status,400);
    check('reject invalid weight',(await call('parcels','POST',{...details,weight:'2q'})).status,400);
    const bulk=await call('parcels/bulk','POST',[details,{...details,quantity:0}]);
    check('report invalid CSV row',[bulk.status,bulk.data.created,bulk.data.errors?.length],[201,1,1]);
    const created=await call('parcels','POST',{...details,weight:'1.4',quantity:'3'});
    check('create warehouse parcel',[created.status,created.data.status,created.data.quantity],[201,'PENDING',3]);
    const id=created.data.id;
    const freeSearch=await call('parcels?available=true&q='+created.data.code);
    check('available stock search',freeSearch.data.data?.map(x=>x.id),[id]);
    const del=await call('parcels/'+id,'DELETE');
    check('preserve historical log on stock deletion',[del.status,await db.auditLog.count({
      where:{entityType:'parcel',entityId:id,action:{in:['create','delete']}}
    })],[200,2]);
  }
  console.log('Result:', checks.filter(c=>c.ok).length,'/',checks.length);
  if(checks.some(c=>!c.ok)) process.exitCode=1;
}
const db=new PrismaClient();
run(db).catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.$disconnect());
