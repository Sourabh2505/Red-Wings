const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  organisation:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true,index:true},
  hospital:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true,index:true},
  bloodGroup:{type:String,enum:["A+","A-","B+","B-","AB+","AB-","O+","O-"],required:true},
  quantity:{type:Number,min:1,max:100000,required:true},
  status:{type:String,enum:["pending","approved","declined","cancelled","dispatched","received"],default:"pending"},
  submissionKey:{type:String,select:false},
  priority:{type:String,enum:["standard","expedited"],default:"standard"},
  movement:{type:mongoose.Schema.Types.ObjectId,ref:"Inventory"},
  dispatchedAt:Date,receivedAt:Date,
  demoExpiresAt:{type:Date,expires:0}
},{timestamps:true});
schema.index({hospital:1,submissionKey:1},{unique:true,partialFilterExpression:{submissionKey:{$type:"string"}}});
schema.index({organisation:1,createdAt:-1});
schema.index({hospital:1,createdAt:-1});
module.exports=mongoose.model("BloodRequest",schema);
