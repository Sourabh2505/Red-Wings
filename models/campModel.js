const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 organisation:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true,index:true},
 title:{type:String,required:true,maxlength:80},
 location:{type:String,enum:["Demo North Hall","Demo Central Hall","Demo South Hall"],required:true},
 startsAt:{type:Date,required:true,index:true},
 capacity:{type:Number,min:1,max:200,required:true},
 status:{type:String,enum:["open","closed"],default:"open"},
 revision:{type:Number,default:0,select:false},
 demoExpiresAt:{type:Date,expires:0}
},{timestamps:true});
module.exports=mongoose.model("DonationCamp",schema);
