const express=require("express");
const mongoose=require("mongoose");
const User=require("../models/userModel");
const Inventory=require("../models/inventoryModel");
const Request=require("../models/requestModel");
const Audit=require("../models/auditModel");
const auth=require("../middlewares/authMiddelware");
const {GROUPS,OperationError,scopeFor,validQuantity,allowedSources,transaction,recordMovement,sendError}=require("../services/operations");
const router=express.Router();
const projection="role name hospitalName organisationName email address createdAt";
const auditProjection="role name hospitalName organisationName";
const ownFilter=u=>u.role==="organisation"?{organisation:u._id}:u.role==="hospital"?{hospital:u._id}:u.role==="donar"?{donar:u._id}:null;
router.use(auth);
router.get("/",async(req,res)=>{
  try{
    const u=req.authUser,own=ownFilter(u),scope=scopeFor(u);
    const requestFilter=["organisation","hospital"].includes(u.role)?own:null;
    const peopleFilter=u.role==="admin"?{}:u.role==="organisation"?{...scope,role:{$in:["donar","hospital"]}}:{...scope,role:"organisation"};
    const [records,people,requests,summary,totalRecords,audit,auditTotal,requestCounts]=await Promise.all([
      own?Inventory.find(own).sort({createdAt:-1}).limit(500).populate("organisation",projection).populate("donar",projection).populate("hospital",projection).lean():[],
      User.find(peopleFilter).select(projection).sort({createdAt:-1}).limit(200).lean(),
      requestFilter?Request.find(requestFilter).sort({createdAt:-1}).limit(200).populate("organisation",projection).populate("hospital",projection).lean():[],
      own?Inventory.aggregate([{$match:own},{$group:{_id:{bloodGroup:"$bloodGroup",type:"$inventoryType"},quantity:{$sum:"$quantity"},count:{$sum:1}}}]):[],
      own?Inventory.countDocuments(own):0,
      own?Audit.find(own).sort({createdAt:-1}).limit(300).populate("actor",auditProjection).lean():[],
      own?Audit.countDocuments(own):0,
      requestFilter?Request.aggregate([{$match:requestFilter},{$group:{_id:"$status",count:{$sum:1}}}]):[]
    ]);
    res.json({success:true,records,people,requests,summary,totalRecords,audit,auditTotal,requestCounts});
  }catch(error){sendError(res,error);}
});
router.post("/requests",async(req,res)=>{
  try{
    const u=req.authUser,{organisation,bloodGroup,priority="standard",submissionKey}=req.body,quantity=Number(req.body.quantity);
    if(u.role!=="hospital")throw new OperationError(403,"Only hospitals can submit requests.");
    if(!mongoose.isValidObjectId(organisation)||!GROUPS.includes(bloodGroup)||!validQuantity(quantity)||!["standard","expedited"].includes(priority))throw new OperationError(400,"Select a centre, blood group, priority and a valid quantity.");
    if(submissionKey!==undefined&&(typeof submissionKey!=="string"||!/^[a-zA-Z0-9-]{16,64}$/.test(submissionKey)))throw new OperationError(400,"Invalid request reference.");
    const record=await transaction(async session=>{
      // Serialize creation per hospital, including the pending-request limit.
      await User.updateOne({_id:u._id,role:"hospital"},{$inc:{inventoryRevision:1}},{session,timestamps:false});
      if(submissionKey){
        const old=await Request.findOne({hospital:u._id,submissionKey}).session(session);
        if(old){
          if(String(old.organisation)!==String(organisation)||old.bloodGroup!==bloodGroup||old.quantity!==quantity||old.priority!==priority)throw new OperationError(409,"This submission reference was already used for different details.");
          return old;
        }
      }
      const partner=await User.findOne({_id:organisation,role:"organisation",...scopeFor(u)}).session(session);
      if(!partner)throw new OperationError(404,"Blood centre is unavailable.");
      if(await Request.countDocuments({hospital:u._id,status:{$in:["pending","approved"]}}).session(session)>=20)throw new OperationError(429,"Maximum 20 open requests per workspace.");
      const [r]=await Request.create([{organisation:partner._id,hospital:u._id,bloodGroup,quantity,priority,submissionKey,demoExpiresAt:u.demoExpiresAt}],{session});
      await Audit.create([{actor:u._id,organisation:partner._id,hospital:u._id,event:"request.created",target:r._id,request:r._id,bloodGroup,quantity,demoExpiresAt:u.demoExpiresAt}],{session});
      return r;
    });
    res.status(201).json({success:true,request:record});
  }catch(error){sendError(res,error);}
});
router.patch("/requests/:id",async(req,res)=>{
  try{
    const u=req.authUser,{status}=req.body;
    if(!mongoose.isValidObjectId(req.params.id))throw new OperationError(400,"Invalid request.");
    const sources=allowedSources(u.role,status),filter=ownFilter(u);
    if(!sources.length||!filter)throw new OperationError(403,"This action is not permitted.");
    const record=await transaction(async session=>{
      const r=await Request.findOne({_id:req.params.id,...filter,status:{$in:sources}}).session(session);
      if(!r)throw new OperationError(409,"Request is no longer in the required state or accessible.");
      if(status==="dispatched"){
        const partner=await User.findOne({_id:r.hospital,role:"hospital",...scopeFor(u)}).session(session);
        if(!partner)throw new OperationError(404,"Hospital account is unavailable.");
        const movement=await recordMovement({actor:u,partner,bloodGroup:r.bloodGroup,quantity:r.quantity,inventoryType:"out",request:r._id},session);
        r.movement=movement._id;r.dispatchedAt=new Date();
      }
      if(status==="received")r.receivedAt=new Date();
      r.status=status;await r.save({session});
      await Audit.create([{actor:u._id,organisation:r.organisation,hospital:r.hospital,event:"request."+status,target:r._id,request:r._id,bloodGroup:r.bloodGroup,quantity:r.quantity,demoExpiresAt:r.demoExpiresAt}],{session});
      return r;
    });
    res.json({success:true,request:record});
  }catch(error){sendError(res,error);}
});
module.exports=router;
