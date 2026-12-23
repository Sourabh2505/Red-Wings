const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  organisation:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true,index:true},
  hospital:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true,index:true},
  bloodGroup:{type:String,enum:["A+","A-","B+","B-","AB+","AB-","O+","O-"],required:true},
  quantity:{type:Number,min:1,max:100000,required:true},
  status:{type:String,enum:["pending","approved","declined","cancelled"],default:"pending"},
  demoExpiresAt:{type:Date,expires:0}
},{timestamps:true});
module.exports=mongoose.model("BloodRequest",schema);
