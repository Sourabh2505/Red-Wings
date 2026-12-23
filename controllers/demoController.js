const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/userModel");
const Inventory = require("../models/inventoryModel");
const BloodRequest = require("../models/requestModel");
const Audit = require("../models/auditModel");
const Unit=require("../models/unitModel");
const Camp=require("../models/campModel");
const Booking=require("../models/bookingModel");

const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const attempts = new Map();
const demoController = async (req, res) => {
  if (process.env.DEMO_MODE !== "true") return res.status(404).json({success:false,message:"Demo workspace unavailable."});
  const now = Date.now();
  for (const [key, value] of attempts) if (value.until < now) attempts.delete(key);
  const key = req.ip || "unknown";
  const bucket = attempts.get(key) || {count:0,until:now+600000};
  if (bucket.count >= 12 || attempts.size >= 1000) return res.status(429).json({success:false,message:"Demo creation is temporarily limited. Try again in a few minutes."});
  bucket.count++; attempts.set(key,bucket);
  const demoSession = crypto.randomBytes(12).toString("hex");
  const demoExpiresAt = new Date(now + 24*3600000);
  try {
    const password = await bcrypt.hash(crypto.randomBytes(24).toString("hex"), 10);
    const common = {password, address:"Fictional demo location",phone:"0000000000",demoSession,demoExpiresAt};
    const [organisation,hospital,donor,partner,clinic,donor2] = await User.insertMany([
      {...common,role:"organisation",organisationName:"Red Wings Blood Centre",email:"centre-"+demoSession+"@example.test"},
      {...common,role:"hospital",hospitalName:"City Demo Hospital",email:"hospital-"+demoSession+"@example.test"},
      {...common,role:"donar",name:"Aarav Demo",email:"donor-"+demoSession+"@example.test"},
      {...common,role:"organisation",organisationName:"Northside Donation Centre",email:"north-"+demoSession+"@example.test"},
      {...common,role:"hospital",hospitalName:"Hope Demo Clinic",email:"clinic-"+demoSession+"@example.test"},
      {...common,role:"donar",name:"Mira Demo",email:"mira-"+demoSession+"@example.test"}
    ]);
    const records=[];
    const at = days => new Date(now-days*86400000);
    groups.forEach((bloodGroup,i)=>{
      const d=i%2===0?donor:donor2;
      records.push({bloodGroup,quantity:[2100,750,1600,600,1400,250,2400,800][i],inventoryType:"in",organisation:organisation._id,donar:d._id,email:d.email,createdAt:at(12-i),demoExpiresAt});
      const h=i%3===0?clinic:hospital;
      records.push({bloodGroup,quantity:[500,300,650,200,600,150,900,550][i],inventoryType:"out",organisation:organisation._id,hospital:h._id,email:h.email,createdAt:at(8-i),demoExpiresAt});
      if(i%2===0){
        records.push({bloodGroup,quantity:900,inventoryType:"in",organisation:partner._id,donar:donor._id,email:donor.email,createdAt:at(15-i),demoExpiresAt});
        records.push({bloodGroup,quantity:300,inventoryType:"out",organisation:partner._id,hospital:hospital._id,email:hospital.email,createdAt:at(3),demoExpiresAt});
      }
    });
    const movements=await Inventory.insertMany(records);
    const requests=await BloodRequest.insertMany([
      {organisation:organisation._id,hospital:hospital._id,bloodGroup:"O-",quantity:250,status:"pending",demoExpiresAt},
      {organisation:partner._id,hospital:hospital._id,bloodGroup:"A+",quantity:300,status:"approved",demoExpiresAt},
      {organisation:organisation._id,hospital:clinic._id,bloodGroup:"B+",quantity:400,status:"declined",demoExpiresAt}
    ]);
    await Audit.insertMany([
      ...movements.map(m=>({actor:m.organisation,organisation:m.organisation,hospital:m.hospital,donar:m.donar,event:m.inventoryType==="in"?"movement.received":"movement.issued",target:m._id,bloodGroup:m.bloodGroup,quantity:m.quantity,createdAt:m.createdAt,demoExpiresAt})),
      ...requests.flatMap(r=>[
        {actor:r.hospital,organisation:r.organisation,hospital:r.hospital,event:"request.created",target:r._id,request:r._id,bloodGroup:r.bloodGroup,quantity:r.quantity,demoExpiresAt},
        ...(r.status==="pending"?[]:[{actor:r.organisation,organisation:r.organisation,hospital:r.hospital,event:"request."+r.status,target:r._id,request:r._id,bloodGroup:r.bloodGroup,quantity:r.quantity,demoExpiresAt}])
      ])
    ]);
    await Unit.insertMany(groups.map((bloodGroup,i)=>({
      organisation:organisation._id,bloodGroup,component:["whole blood","red cells","plasma","platelets"][i%4],quantity:200+i*25,
      collectedAt:at(3+i),expiryAt:new Date(now+(i===0?-1:i===1?1:4+i)*86400000),
      storageArea:i===2?"Demo quarantine":"Demo storage A",status:i===2?"quarantined":"recorded",
      history:[{status:"recorded",actor:organisation._id,at:at(3+i)},...(i===2?[{status:"quarantined",actor:organisation._id}]:[])],demoExpiresAt
    })));
    const [camp]=await Camp.insertMany([
      {organisation:organisation._id,title:"Red Wings Community Drive",location:"Demo Central Hall",startsAt:new Date(now+8*3600000),capacity:30,demoExpiresAt},
      {organisation:partner._id,title:"Northside Donation Day",location:"Demo North Hall",startsAt:new Date(now+18*3600000),capacity:20,demoExpiresAt}
    ]);
    await Booking.create({camp:camp._id,organisation:organisation._id,donor:donor2._id,history:[{status:"booked"}],demoExpiresAt});
    const sessions={};
    for(const u of [organisation,hospital,donor]){
      const safe=u.toObject();delete safe.password;
      sessions[u.role]={user:safe,token:jwt.sign({userId:u._id},process.env.JWT_SECRET,{expiresIn:"1d"})};
    }
    res.status(201).json({success:true,sessions,expiresAt:demoExpiresAt});
  }catch(error){
    // Remove only documents created for this failed demo session.
    const ids=(await User.find({demoSession}).select("_id").catch(()=>[])).map(u=>u._id);
    if(ids.length){await Promise.allSettled([Inventory.deleteMany({organisation:{$in:ids}}),BloodRequest.deleteMany({organisation:{$in:ids}}),Audit.deleteMany({organisation:{$in:ids}}),Unit.deleteMany({organisation:{$in:ids}}),Camp.deleteMany({organisation:{$in:ids}}),Booking.deleteMany({organisation:{$in:ids}}),User.deleteMany({demoSession})]);}
    console.error("Demo setup failed:",error.name);
    res.status(500).json({success:false,message:"Could not create the demo workspace. Please try again."});
  }
};
module.exports=demoController;
