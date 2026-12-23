const mongoose=require("mongoose");
const {Schema}=mongoose;
const ref={type:Schema.Types.ObjectId,ref:"users"};
const history=new Schema({status:{type:String,required:true},actor:{...ref,required:true},at:{type:Date,default:Date.now}},{_id:false});
const schema=new Schema({
 organisation:{...ref,required:true,index:true},
 hospital:{...ref,index:true},
 bloodGroup:{type:String,enum:["A+","A-","B+","B-","AB+","AB-","O+","O-"],required:true},
 component:{type:String,enum:["whole blood","red cells","plasma","platelets"],required:true},
 quantity:{type:Number,min:1,max:2000,required:true},
 collectedAt:{type:Date,required:true},
 expiryAt:{type:Date,required:true},
 storageArea:{type:String,enum:["Demo storage A","Demo storage B","Demo quarantine"],required:true},
 status:{type:String,enum:["recorded","quarantined","transferred","received","discarded"],default:"recorded"},
 history:[history],
 demoExpiresAt:{type:Date,expires:0}
},{timestamps:true});
schema.index({organisation:1,createdAt:-1});
schema.index({hospital:1,createdAt:-1});
module.exports=mongoose.model("TrackedUnit",schema);
