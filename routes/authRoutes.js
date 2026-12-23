const express = require("express");
const {
  registerController,
  loginController,
  currentUserController,
} = require("../controllers/authController");
const authMiddelware = require("../middlewares/authMiddelware");

const router = express.Router();
// Bounded, per-instance throttling for public authentication routes.
const buckets=new Map();
function throttle(key,max,windowMs){
  return (req,res,next)=>{
    const now=Date.now();
    for(const [k,v] of buckets)if(v.until<=now)buckets.delete(k);
    const id=key+":"+req.ip;
    if(!buckets.has(id)&&buckets.size>=10000)return res.status(429).json({success:false,message:"Too many requests. Please wait."});
    const bucket=buckets.get(id)||{count:0,until:now+windowMs};
    if(bucket.count>=max){res.set("Retry-After",String(Math.ceil((bucket.until-now)/1000)));return res.status(429).json({success:false,message:"Too many attempts. Please wait before retrying."});}
    bucket.count++;buckets.set(id,bucket);next();
  };
}

//routes
//REGISTER || POST
router.post("/register", throttle("register",12,600000), registerController);
router.post("/demo", require("../controllers/demoController"));

//LOGIN || POST
router.post("/login", throttle("login",30,600000), loginController);

//GET CURRENT USER || GET
router.get("/current-user", authMiddelware, currentUserController);

module.exports = router;
