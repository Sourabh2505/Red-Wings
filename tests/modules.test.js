const test=require("node:test");
const assert=require("node:assert/strict");
const {unitTransition,parseUnit,planningSeries,bookingTransition}=require("../services/modules");
test("individual-unit transitions are role restricted and quarantine cannot transfer",()=>{
 assert.equal(unitTransition("organisation","recorded","transferred"),true);
 assert.equal(unitTransition("organisation","quarantined","transferred"),false);
 assert.equal(unitTransition("hospital","transferred","received"),true);
 assert.equal(unitTransition("donar","recorded","transferred"),false);
 assert.equal(unitTransition("organisation","discarded","recorded"),false);
});
test("unit registration validates component, volume and date order",()=>{
 const base={bloodGroup:"O+",component:"plasma",quantity:100,collectedAt:"2026-12-20",expiryAt:"2026-12-23",storageArea:"Demo storage A"};
 assert.equal(parseUnit(base,new Date("2026-12-22")).quantity,100);
 for(const patch of [{quantity:-1},{quantity:2001},{component:"invalid"},{expiryAt:"2026-12-19"},{storageArea:"private address"}])assert.throws(()=>parseUnit({...base,...patch},new Date("2026-12-22")));
});
test("projection excludes today, includes zero days and withholds sparse estimates",()=>{
 const now=new Date("2026-12-23T12:00:00Z");
 const rows=[10,11,12,13].map(d=>({_id:"2026-12-"+d,volume:140,count:1}));
 rows.push({_id:"2026-12-23",volume:9000,count:100});
 const output=planningSeries(rows,now);
 assert.equal(output.dailyEstimate,40);
 assert.equal(output.forecast.length,7);
 assert.equal(output.days.at(-1).volume,9000);
 assert.equal(planningSeries(rows.slice(0,1),now).forecast.length,0);
});
test("reservation cancellation and attendance are role/time restricted",()=>{
 assert.equal(bookingTransition("donar","booked","cancelled",false),true);
 assert.equal(bookingTransition("donar","booked","cancelled",true),false);
 assert.equal(bookingTransition("organisation","booked","attended",true),true);
 assert.equal(bookingTransition("organisation","booked","attended",false),false);
 assert.equal(bookingTransition("donar","booked","attended",true),false);
});
test("linear trend fits and clamps negative projections",()=>{
 const {fitTrend}=require("../services/modules");
 assert.equal(fitTrend([10,20,30])(3),40);
 assert.equal(fitTrend([30,20,10])(10),0);
});
