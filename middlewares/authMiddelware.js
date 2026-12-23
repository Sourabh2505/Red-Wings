const jwt=require("jsonwebtoken");
const User=require("../models/userModel");
module.exports=async(req,res,next)=>{
  try{
    const match=/^Bearer\s+([^\s]+)\s*$/i.exec(req.headers.authorization||"");
    if(!match)throw new Error("Missing token");
    const decoded=jwt.verify(match[1],process.env.JWT_SECRET,{algorithms:["HS256"]});
    const user=await User.findById(decoded.userId);
    if(!user||(user.demoExpiresAt&&user.demoExpiresAt<=new Date()))throw new Error("Expired session");
    req.body=req.body&&typeof req.body==="object"&&!Array.isArray(req.body)?req.body:{};
    req.body.userId=user._id.toString();
    req.authUser=user;
    next();
  }catch(error){res.status(401).json({success:false,message:"Session expired or not authorised. Please sign in again."});}
};
