const {GROUPS,OperationError}=require("./operations");
const COMPONENTS=["whole blood","red cells","plasma","platelets"];
const STORAGE=["Demo storage A","Demo storage B","Demo quarantine"];
const LOCATIONS=["Demo North Hall","Demo Central Hall","Demo South Hall"];
const DAY=86400000;
function unitTransition(role,from,to){
 return role==="organisation"&&(
 (from==="recorded"&&["quarantined","transferred","discarded"].includes(to))||
 (from==="quarantined"&&to==="discarded")
 )||role==="hospital"&&from==="transferred"&&to==="received";
}
function parseUnit(body,now=new Date()){
 const {bloodGroup,component,storageArea}=body,quantity=Number(body.quantity);
 const collectedAt=new Date(body.collectedAt),expiryAt=new Date(body.expiryAt);
 if(!GROUPS.includes(bloodGroup)||!COMPONENTS.includes(component)||!STORAGE.includes(storageArea)||!Number.isInteger(quantity)||quantity<1||quantity>2000||!Number.isFinite(+collectedAt)||!Number.isFinite(+expiryAt)||+collectedAt>+now+DAY||+expiryAt<=+collectedAt)
 throw new OperationError(400,"Enter valid fictional unit details and an expiry after collection.");
 return {bloodGroup,component,storageArea,quantity,collectedAt,expiryAt};
}
function fitTrend(values){
 const n=values.length,mx=(n-1)/2,my=values.reduce((a,b)=>a+b,0)/n;
 const slope=values.reduce((sum,v,i)=>sum+(i-mx)*(v-my),0)/Math.max(1,values.reduce((sum,v,i)=>sum+(i-mx)**2,0));
 return i=>Math.max(0,Math.round(my+slope*(i-mx)));
}
function planningSeries(rows,now=new Date()){
 const end=new Date(now);end.setUTCHours(0,0,0,0);
 const days=Array.from({length:28},(_,i)=>{const date=new Date(+end-(27-i)*DAY).toISOString().slice(0,10);return {date,volume:0,count:0};});
 const index=new Map(days.map(d=>[d.date,d]));
 rows.forEach(r=>{const item=index.get(r._id);if(item){item.volume=r.volume;item.count=r.count;}});
 // Exclude today's incomplete day, use 14 complete days; no clinical prediction.
 const window=days.slice(-15,-1),active=window.filter(d=>d.count>0).length;
 const estimate=Math.round(window.reduce((sum,d)=>sum+d.volume,0)/window.length);
 const previous=window.slice(0,7).reduce((sum,d)=>sum+d.volume,0);
 const recent=window.slice(7).reduce((sum,d)=>sum+d.volume,0);
 const train=window.slice(0,10),holdout=window.slice(10);
 const trendReady=train.filter(d=>d.count>0).length>=4&&holdout.some(d=>d.count>0);
 const values=train.map(d=>d.volume);
 const baselineTrain=values.reduce((a,b)=>a+b,0)/values.length;
 const trendTrain=fitTrend(values);
 const mae=fn=>Math.round(holdout.reduce((sum,d,i)=>sum+Math.abs(d.volume-fn(i)),0)/holdout.length);
 const modelComparison=trendReady?{baselineMAE:mae(()=>baselineTrain),trendMAE:mae(i=>trendTrain(10+i)),testDays:holdout.length}:null;
 const trendFull=fitTrend(window.map(d=>d.volume));
 const trendForecast=trendReady?Array.from({length:7},(_,i)=>({date:new Date(+end+(i+1)*DAY).toISOString().slice(0,10),volume:trendFull(15+i)})):[];
 return {days,activeDays:active,modelComparison,trendForecast,forecast:active>=4?Array.from({length:7},(_,i)=>({date:new Date(+end+(i+1)*DAY).toISOString().slice(0,10),volume:estimate})):[],previous,recent,dailyEstimate:active>=4?estimate:null};
}
function bookingTransition(role,from,to,hasStarted){
 return role==="donar"&&!hasStarted&&from==="booked"&&to==="cancelled"||
 role==="organisation"&&hasStarted&&from==="booked"&&["attended","no-show"].includes(to);
}
module.exports={fitTrend,COMPONENTS,STORAGE,LOCATIONS,DAY,parseUnit,unitTransition,planningSeries,bookingTransition};
