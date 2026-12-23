const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 camp:{type:mongoose.Schema.Types.ObjectId,ref:"DonationCamp",required:true,index:true},
 organisation:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true,index:true},
 donor:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true,index:true},
 status:{type:String,enum:["booked","cancelled","attended","no-show"],default:"booked"},
 history:[{_id:false,status:String,at:{type:Date,default:Date.now}}],
 demoExpiresAt:{type:Date,expires:0}
},{timestamps:true});
schema.index({camp:1,donor:1},{unique:true});
module.exports=mongoose.model("CampBooking",schema);
