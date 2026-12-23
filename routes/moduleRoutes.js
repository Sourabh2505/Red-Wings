const express=require("express");
const mongoose=require("mongoose");
const auth=require("../middlewares/authMiddelware");
const User=require("../models/userModel");
const Inventory=require("../models/inventoryModel");
const Unit=require("../models/unitModel");
const Camp=require("../models/campModel");
const Booking=require("../models/bookingModel");
const Audit=require("../models/auditModel");
const {GROUPS,scopeFor,transaction,OperationError,sendError}=require("../services/operations");
const {DAY,LOCATIONS,parseUnit,unitTransition,planningSeries,bookingTransition}=require("../services/modules");
const router=express.Router();
const nameProjection="role name organisationName hospitalName";
const ownUnit=u=>u.role==="organisation"?{organisation:u._id}:u.role==="hospital"?{hospital:u._id}:null;
const idCheck=id=>{if(!mongoose.isValidObjectId(id))throw new OperationError(400,"Invalid reference.");};
const only=(u,role)=>{if(u.role!==role)throw new OperationError(403,"This action is not permitted.");};
const wrap=fn=>async(req,res)=>{try{await fn(req,res);}catch(e){sendError(res,e);}};
router.use(auth);
router.get("/updates",wrap(async(req,res)=>{
 const u=req.authUser,filter=u.role==="organisation"?{organisation:u._id}:u.role==="hospital"?{hospital:u._id}:u.role==="donar"?{donar:u._id}:null;
 if(!filter)throw new OperationError(403,"Not permitted.");
 const events=await Audit.find(filter).select("event target request bloodGroup quantity createdAt").sort({createdAt:-1}).limit(20).lean();
 res.json({success:true,events});
}));
// Individual-unit register: explicitly separate from aggregate stock and not clinical release.
router.get("/units",wrap(async(req,res)=>{
 const filter=ownUnit(req.authUser);if(!filter)throw new OperationError(403,"Unit records are restricted to centres and hospitals.");
 const [units,total]=await Promise.all([Unit.find(filter).sort({createdAt:-1}).limit(200).populate("organisation hospital history.actor",nameProjection).lean(),Unit.countDocuments(filter)]);
 res.json({success:true,units,total});
}));
router.post("/units",wrap(async(req,res)=>{
 const u=req.authUser;only(u,"organisation");
 const values=parseUnit(req.body);
 const status=values.storageArea==="Demo quarantine"?"quarantined":"recorded";
 const unit=await Unit.create({...values,organisation:u._id,status,history:[{status:"recorded",actor:u._id},...(status==="quarantined"?[{status,actor:u._id}]:[])],demoExpiresAt:u.demoExpiresAt});
 res.status(201).json({success:true,unit});
}));
router.patch("/units/:id",wrap(async(req,res)=>{
 const u=req.authUser,filter=ownUnit(u);if(!filter)throw new OperationError(403,"Not permitted.");
 idCheck(req.params.id);
 const unit=await Unit.findOne({_id:req.params.id,...filter});
 if(!unit)throw new OperationError(404,"Unit not found.");
 const {status,hospital}=req.body;
 if(!unitTransition(u.role,unit.status,status))throw new OperationError(409,"Invalid unit transition.");
 const changes={status};
 if(status==="transferred"){
   idCheck(hospital);
   if(+unit.expiryAt<=Date.now()||unit.storageArea==="Demo quarantine")throw new OperationError(409,"This fictional unit is past recorded expiry or in quarantine.");
   const partner=await User.findOne({_id:hospital,role:"hospital",...scopeFor(u)});
   if(!partner)throw new OperationError(404,"Hospital not found.");
   changes.hospital=partner._id;
 }
 if(status==="quarantined")changes.storageArea="Demo quarantine";
 const next=await Unit.findOneAndUpdate({_id:unit._id,...filter,status:unit.status},{$set:changes,$push:{history:{status,actor:u._id,at:new Date()}}},{new:true,runValidators:true});
 if(!next)throw new OperationError(409,"Unit changed. Refresh and retry.");
 res.json({success:true,unit:next});
}));
// Daily operational forecasts based on complete historical days.
router.get("/planning",wrap(async(req,res)=>{
 const u=req.authUser,filter=u.role==="organisation"?{organisation:u._id,inventoryType:"out"}:u.role==="hospital"?{hospital:u._id,inventoryType:"out"}:u.role==="donar"?{donar:u._id,inventoryType:"in"}:null;
 if(!filter)throw new OperationError(403,"Not permitted.");
 const rows=await Inventory.aggregate([{$match:{...filter,createdAt:{$gte:new Date(Date.now()-29*DAY)}}},{$group:{_id:{$dateToString:{format:"%Y-%m-%d",date:"$createdAt",timezone:"UTC"}},volume:{$sum:"$quantity"},count:{$sum:1}}}]);
 res.json({success:true,...planningSeries(rows),metric:u.role==="donar"?"Recorded donation activity":"Recorded outgoing/incoming volume"});
}));
// Same-session network only. No real location or donor identity is returned.
router.get("/network",wrap(async(req,res)=>{
 const u=req.authUser;
 if(!["organisation","hospital","donar"].includes(u.role))throw new OperationError(403,"Not permitted.");
 const facilities=await User.find({...scopeFor(u),role:{$in:["organisation","hospital"]}}).select(nameProjection).sort({_id:1}).limit(100).lean();
 const centreIds=facilities.filter(f=>f.role==="organisation").map(f=>f._id);
 const stocks=u.role!=="donar"?await Inventory.aggregate([{$match:{organisation:{$in:centreIds}}},{$group:{_id:{centre:"$organisation",group:"$bloodGroup"},stock:{$sum:{$cond:[{$eq:["$inventoryType","in"]},"$quantity",{$multiply:["$quantity",-1]}]}}}}]):[];
 res.json({success:true,facilities:facilities.map(f=>({...f,stock:stocks.filter(s=>String(s._id.centre)===String(f._id)).map(s=>({group:s._id.group,volume:s.stock}))}))});
}));
// Camp planning and attendance. A transaction serializes bookings against capacity.
router.get("/camps",wrap(async(req,res)=>{
 const u=req.authUser;if(!["organisation","donar"].includes(u.role))throw new OperationError(403,"Not permitted.");
 const centres=u.role==="organisation"?[u._id]:await User.find({role:"organisation",...scopeFor(u)}).distinct("_id");
 const camps=await Camp.find({organisation:{$in:centres}}).sort({startsAt:1}).limit(100).populate("organisation",nameProjection).lean();
 const ids=camps.map(c=>c._id);
 const counts=await Booking.aggregate([{$match:{camp:{$in:ids},status:"booked"}},{$group:{_id:"$camp",count:{$sum:1}}}]);
 const bookings=await Booking.find({camp:{$in:ids},...(u.role==="donar"?{donor:u._id}:{organisation:u._id})}).sort({createdAt:-1}).limit(500).populate("donor",nameProjection).lean();
 res.json({success:true,camps:camps.map(c=>({...c,booked:counts.find(x=>String(x._id)===String(c._id))?.count||0})),bookings});
}));
router.post("/camps",wrap(async(req,res)=>{
 const u=req.authUser;only(u,"organisation");
 const title=typeof req.body.title==="string"?req.body.title.trim():"",startsAt=new Date(req.body.startsAt),capacity=Number(req.body.capacity),location=req.body.location;
 if(!title||title.length>80||!LOCATIONS.includes(location)||!Number.isFinite(+startsAt)||+startsAt<=Date.now()||+startsAt>Date.now()+90*DAY||!Number.isInteger(capacity)||capacity<1||capacity>200)throw new OperationError(400,"Enter a fictional camp title, location, future date and capacity (1–200).");
 const camp=await Camp.create({title,location,startsAt,capacity,organisation:u._id,demoExpiresAt:u.demoExpiresAt});
 res.status(201).json({success:true,camp});
}));
router.patch("/camps/:id/close",wrap(async(req,res)=>{
 const u=req.authUser;only(u,"organisation");idCheck(req.params.id);
 const camp=await Camp.findOneAndUpdate({_id:req.params.id,organisation:u._id,status:"open"},{$set:{status:"closed"},$inc:{revision:1}},{new:true});
 if(!camp)throw new OperationError(409,"Camp is closed or inaccessible.");
 res.json({success:true,camp});
}));
router.post("/camps/:id/book",wrap(async(req,res)=>{
 const u=req.authUser;only(u,"donar");idCheck(req.params.id);
 const booking=await transaction(async session=>{
   const camp=await Camp.findOneAndUpdate({_id:req.params.id,status:"open",startsAt:{$gt:new Date()}},{$inc:{revision:1}},{new:true,session});
   if(!camp)throw new OperationError(409,"Booking is closed or unavailable.");
   if(!await User.exists({_id:camp.organisation,role:"organisation",...scopeFor(u)}).session(session))throw new OperationError(404,"Camp unavailable.");
   const existing=await Booking.findOne({camp:camp._id,donor:u._id}).session(session);
   if(existing?.status==="booked")return existing;
   if(existing&&existing.status!=="cancelled")throw new OperationError(409,"This appointment is already completed.");
   if(await Booking.countDocuments({camp:camp._id,status:"booked"}).session(session)>=camp.capacity)throw new OperationError(409,"Camp is full.");
   if(existing){existing.status="booked";existing.history.push({status:"booked"});await existing.save({session});return existing;}
   const [created]=await Booking.create([{camp:camp._id,organisation:camp.organisation,donor:u._id,history:[{status:"booked"}],demoExpiresAt:u.demoExpiresAt}],{session});
   return created;
 });
 res.status(201).json({success:true,booking});
}));
router.patch("/bookings/:id",wrap(async(req,res)=>{
 const u=req.authUser;idCheck(req.params.id);
 const owner=u.role==="donar"?{donor:u._id}:u.role==="organisation"?{organisation:u._id}:null;
 if(!owner)throw new OperationError(403,"Not permitted.");
 const status=req.body.status;
 const booking=await transaction(async session=>{
   const current=await Booking.findOne({_id:req.params.id,...owner}).session(session);
   if(!current)throw new OperationError(404,"Booking not found.");
   const camp=await Camp.findOneAndUpdate({_id:current.camp},{$inc:{revision:1}},{new:true,session});
   if(!camp||!bookingTransition(u.role,current.status,status,+camp.startsAt<=Date.now()))throw new OperationError(409,"Invalid appointment action.");
   current.status=status;current.history.push({status});await current.save({session});return current;
 });
 res.json({success:true,booking});
}));
module.exports=router;
