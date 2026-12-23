const mongoose = require("mongoose");
const User = require("../models/userModel");
const Inventory = require("../models/inventoryModel");
const Audit = require("../models/auditModel");

const GROUPS = ["A+","A-","B+","B-","AB+","AB-","O+","O-"];
class OperationError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
const scopeFor=u=>u.demoSession?{demoSession:u.demoSession}:{demoSession:{$exists:false}};
const validQuantity=n=>Number.isSafeInteger(n)&&n>0&&n<=100000;
const transitions={
  organisation:{approved:["pending"],declined:["pending"],dispatched:["approved"]},
  hospital:{cancelled:["pending","approved"],received:["dispatched"]}
};
const allowedSources=(role,status)=>transitions[role]?.[status]||[];
async function transaction(work){
  const session=await mongoose.startSession();
  try{
    let result;
    await session.withTransaction(async()=>{result=await work(session);},{readConcern:{level:"snapshot"},writeConcern:{w:"majority"}});
    return result;
  }finally{await session.endSession();}
}
// Updating the same centre document serializes all stock writes across instances.
// Transactions retry write conflicts; the stock calculation occurs after taking the lock.
async function lockCentre(id,session){
  const result=await User.updateOne({_id:id,role:"organisation"},{$inc:{inventoryRevision:1}},{session,timestamps:false});
  if(!result.matchedCount)throw new OperationError(404,"Blood centre is unavailable.");
}
async function recordMovement({actor,partner,bloodGroup,quantity,inventoryType,request,movementKey},session){
  await lockCentre(actor._id,session);
  if(movementKey){
    const old=await Inventory.findOne({organisation:actor._id,movementKey}).session(session);
    if(old){
      if(old.bloodGroup!==bloodGroup||old.quantity!==quantity||old.inventoryType!==inventoryType||String(old[inventoryType==="in"?"donar":"hospital"])!==String(partner._id))throw new OperationError(409,"This submission reference was already used for different details.");
      return old;
    }
  }
  if(inventoryType==="out"){
    const [balance]=await Inventory.aggregate([
      {$match:{organisation:actor._id,bloodGroup}},
      {$group:{_id:null,stock:{$sum:{$cond:[{$eq:["$inventoryType","in"]},"$quantity",{$multiply:["$quantity",-1]}]}}}}
    ]).session(session);
    const available=balance?.stock||0;
    if(available<quantity)throw new OperationError(409,`Insufficient recorded stock: ${Math.max(0,available)} mL available for ${bloodGroup}.`);
  }
  const [movement]=await Inventory.create([{
    organisation:actor._id,[inventoryType==="in"?"donar":"hospital"]:partner._id,
    email:partner.email,bloodGroup,quantity,inventoryType,request:request||undefined,movementKey:movementKey||undefined,
    demoExpiresAt:actor.demoExpiresAt
  }],{session});
  await Audit.create([{actor:actor._id,organisation:actor._id,
    [inventoryType==="in"?"donar":"hospital"]:partner._id,
    event:inventoryType==="in"?"movement.received":"movement.issued",
    target:movement._id,request:request||undefined,bloodGroup,quantity,demoExpiresAt:actor.demoExpiresAt}],{session});
  return movement;
}
function sendError(res,error){
  if(error instanceof OperationError)return res.status(error.status).json({success:false,message:error.message});
  console.error("Operation failed:",error.name);
  return res.status(500).json({success:false,message:"Operation could not be completed. Refresh before retrying."});
}
module.exports={GROUPS,OperationError,scopeFor,validQuantity,allowedSources,transaction,recordMovement,sendError};
