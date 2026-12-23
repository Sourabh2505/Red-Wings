const test=require("node:test");
const assert=require("node:assert/strict");
const {allowedSources,validQuantity,recordMovement,OperationError}=require("../services/operations");
const User=require("../models/userModel");
const Inventory=require("../models/inventoryModel");
const Audit=require("../models/auditModel");

test("authorization and request lifecycle",()=>{
  assert.deepEqual(allowedSources("organisation","dispatched"),["approved"]);
  assert.deepEqual(allowedSources("hospital","received"),["dispatched"]);
  assert.deepEqual(allowedSources("hospital","cancelled"),["pending","approved"]);
  assert.deepEqual(allowedSources("donar","approved"),[]);
  assert.deepEqual(allowedSources("hospital","dispatched"),[]);
  assert.deepEqual(allowedSources("organisation","received"),[]);
  assert.deepEqual(allowedSources("admin","dispatched"),[]);
});
test("quantity validation rejects negative, fractional, infinite and oversized values",()=>{
  for(const val of [0,-1,1.5,100001,NaN,Infinity,"250"])assert.equal(validQuantity(val),false);
  assert.equal(validQuantity(250),true);
});
test("insufficient stock prevents movement and audit insertion",async t=>{
  t.mock.method(User,"updateOne",async()=>({matchedCount:1}));
  t.mock.method(Inventory,"aggregate",()=>({session:async()=>[{stock:100}]}));
  const movement=t.mock.method(Inventory,"create",async()=>{throw Error("unexpected write")});
  const audit=t.mock.method(Audit,"create",async()=>{throw Error("unexpected write")});
  await assert.rejects(()=>recordMovement({actor:{_id:"centre"},partner:{_id:"hospital"},bloodGroup:"O+",quantity:250,inventoryType:"out"},{}), e=>e instanceof OperationError&&e.status===409);
  assert.equal(movement.mock.callCount(),0);
  assert.equal(audit.mock.callCount(),0);
});
test("movement and audit share the same database session and request reference",async t=>{
  const session={};
  t.mock.method(User,"updateOne",async()=>({matchedCount:1}));
  t.mock.method(Inventory,"aggregate",()=>({session:async s=>{assert.equal(s,session);return [{stock:500}];}}));
  t.mock.method(Inventory,"create",async([input],options)=>{assert.equal(options.session,session);assert.equal(input.request,"request");assert.equal(input.quantity,250);return [{_id:"movement"}];});
  t.mock.method(Audit,"create",async([input],options)=>{assert.equal(options.session,session);assert.equal(input.request,"request");assert.equal(input.target,"movement");assert.equal(input.event,"movement.issued");});
  const result=await recordMovement({actor:{_id:"centre"},partner:{_id:"hospital",email:"fake@example.test"},bloodGroup:"O+",quantity:250,inventoryType:"out",request:"request"},session);
  assert.equal(result._id,"movement");
});
test("retry of identical movement returns existing record without another stock write",async t=>{
  t.mock.method(User,"updateOne",async()=>({matchedCount:1}));
  const old={_id:"already-saved",bloodGroup:"O+",quantity:250,inventoryType:"out",hospital:"hospital"};
  t.mock.method(Inventory,"findOne",()=>({session:async()=>old}));
  const create=t.mock.method(Inventory,"create",async()=>{throw Error("duplicate write")});
  const audit=t.mock.method(Audit,"create",async()=>{throw Error("duplicate audit")});
  const values={actor:{_id:"centre"},partner:{_id:"hospital"},bloodGroup:"O+",quantity:250,inventoryType:"out",movementKey:"same-key"};
  assert.equal(await recordMovement(values,{}),old);
  await assert.rejects(()=>recordMovement({...values,quantity:300},{}),e=>e instanceof OperationError&&e.status===409);
  assert.equal(create.mock.callCount(),0);assert.equal(audit.mock.callCount(),0);
});
