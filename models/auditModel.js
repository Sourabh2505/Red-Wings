const mongoose=require("mongoose");
const id={type:mongoose.Schema.Types.ObjectId,ref:"users",index:true};
const schema=new mongoose.Schema({
  actor:{...id,required:true},organisation:{...id,required:true},hospital:id,donar:id,
  event:{type:String,required:true,enum:["movement.received","movement.issued","request.created","request.approved","request.declined","request.cancelled","request.dispatched","request.received"]},
  target:{type:mongoose.Schema.Types.ObjectId,required:true},request:{type:mongoose.Schema.Types.ObjectId,ref:"BloodRequest"},
  bloodGroup:String,quantity:Number,demoExpiresAt:{type:Date,expires:0}
},{timestamps:{createdAt:true,updatedAt:false}});
schema.index({organisation:1,createdAt:-1});
schema.index({hospital:1,createdAt:-1});
schema.index({donar:1,createdAt:-1});
module.exports=mongoose.model("AuditEvent",schema);
