const express=require("express");
const mongoose=require("mongoose");
const User=require("../models/userModel");
const Inventory=require("../models/inventoryModel");
const Request=require("../models/requestModel");
const auth=require("../middlewares/authMiddelware");
const router=express.Router();
const groups=["A+","A-","B+","B-","AB+","AB-","O+","O-"];
const projection="role name hospitalName organisationName email address createdAt";
const scopeFor=u=>u.demoSession?{demoSession:u.demoSession}:{demoSession:{$exists:false}};
const safeError=(res,error)=>{console.error("Workspace error:",error.name);return res.status(500).json({success:false,message:"Something went wrong. Please retry."});};
router.use(auth);
router.get("/",async(req,res)=>{
  try{
    const u=req.authUser;
    const scope=scopeFor(u);
    const own=u.role==="organisation"?{organisation:u._id}:u.role==="hospital"?{hospital:u._id}:u.role==="donar"?{donar:u._id}:null;
    const requestFilter=u.role==="organisation"?{organisation:u._id}:u.role==="hospital"?{hospital:u._id}:null;
    const peopleFilter=u.role==="admin"?{}:u.role==="organisation"?{...scope,role:{$in:["donar","hospital"]}}:{...scope,role:"organisation"};
    const [records,people,requests,summary,totalRecords]=await Promise.all([
      own?Inventory.find(own).sort({createdAt:-1}).limit(500).populate("organisation",projection).populate("donar",projection).populate("hospital",projection).lean():[],
      User.find(peopleFilter).select(projection).sort({createdAt:-1}).limit(200).lean(),
      requestFilter?Request.find(requestFilter).sort({createdAt:-1}).limit(200).populate("organisation",projection).populate("hospital",projection).lean():[],
      own?Inventory.aggregate([{$match:own},{$group:{_id:{bloodGroup:"$bloodGroup",type:"$inventoryType"},quantity:{$sum:"$quantity"},count:{$sum:1}}}]):[],
      own?Inventory.countDocuments(own):0
    ]);
    res.json({success:true,records,people,requests,summary,totalRecords});
  }catch(error){safeError(res,error);}
});
router.post("/requests",async(req,res)=>{
  try{
    const u=req.authUser,{organisation,bloodGroup}=req.body,quantity=Number(req.body.quantity);
    if(u.role!=="hospital")return res.status(403).json({success:false,message:"Only hospitals can submit requests."});
    if(!mongoose.isValidObjectId(organisation)||!groups.includes(bloodGroup)||!Number.isInteger(quantity)||quantity<1||quantity>100000)return res.status(400).json({success:false,message:"Select an organisation, blood group and a valid quantity."});
    const partner=await User.findOne({_id:organisation,role:"organisation",...scopeFor(u)});
    if(!partner)return res.status(404).json({success:false,message:"Organisation is unavailable."});
    if(await Request.countDocuments({hospital:u._id,status:"pending"})>=20)return res.status(429).json({success:false,message:"Maximum 20 pending requests per workspace."});
    const record=await Request.create({organisation:partner._id,hospital:u._id,bloodGroup,quantity,demoExpiresAt:u.demoExpiresAt});
    res.status(201).json({success:true,request:record});
  }catch(error){safeError(res,error);}
});
router.patch("/requests/:id",async(req,res)=>{
  try{
    const u=req.authUser,{status}=req.body;
    if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({success:false,message:"Invalid request."});
    const filter=u.role==="organisation"&&["approved","declined"].includes(status)?{organisation:u._id}:u.role==="hospital"&&status==="cancelled"?{hospital:u._id}:null;
    if(!filter)return res.status(403).json({success:false,message:"This action is not permitted."});
    const record=await Request.findOneAndUpdate({_id:req.params.id,status:"pending",...filter},{$set:{status}},{new:true,runValidators:true});
    if(!record)return res.status(409).json({success:false,message:"Request is no longer pending or accessible."});
    res.json({success:true,request:record});
  }catch(error){safeError(res,error);}
});
module.exports=router;
