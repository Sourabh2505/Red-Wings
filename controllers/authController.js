const userModel = require("../models/userModel");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

function safeUser(user) {
  const result = user.toObject();
  delete result.password;
  return result;
}

//Registration call back function
const registerController = async (req, res) => {
  try {
    const allowedRoles = ["donar", "hospital", "organisation"];
    if (!allowedRoles.includes(req.body.role)) {
      return res.status(403).send({ success: false, message: "Public registration is limited to donor, hospital and organisation accounts." });
    }
    if (process.env.DEMO_MODE === "true") {
      if (typeof req.body.email !== "string" || !/^[a-z0-9._+-]+@example\.test$/i.test(req.body.email)) {
        return res.status(400).send({ success: false, message: "Demo only: use a fictional @example.test email." });
      }
      req.body.address = "Demo address";
      req.body.phone = "0000000000";
      req.body.website = "";
    }
    if (typeof req.body.password !== "string" || req.body.password.length < 8 || Buffer.byteLength(req.body.password, "utf8") > 72) {
      return res.status(400).send({ success: false, message: "Use a unique demo password of at least 8 characters (maximum 72 bytes)." });
    }
    const exisitingUser = await userModel.findOne({ email: req.body.email });
    //validation
    if (exisitingUser) {
      return res.status(200).send({
        success: false,
        message: "User ALready exists",
      });
    }
    //hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(req.body.password, salt);
    req.body.password = hashedPassword;
    //rest data
    const {role, name, organisationName, hospitalName, email, password, phone, address, website} = req.body;
    const user = new userModel({role, name, organisationName, hospitalName, email, password, phone, address, website});
    await user.save();
    return res.status(201).send({
      success: true,
      message: "User Registerd Successfully",
      user: user ? safeUser(user) : null,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send({
      success: false,
      message: "Error In Register API",
    });
  }
};

//login call back
const loginController = async (req, res) => {
  try {
    if (typeof req.body.email !== "string" || typeof req.body.password !== "string") return res.status(400).json({success:false,message:"Invalid credentials."});
    const user = await userModel.findOne({ email: req.body.email }).select("+password");
    if (!user) {
      return res.status(404).send({
        success: false,
        message: "Invalid Credentials",
      });
    }
    //check role
    if (user.role !== req.body.role) {
      return res.status(500).send({
        success: false,
        message: "role dosent match",
      });
    }
    //compare password
    const comparePassword = await bcrypt.compare(
      req.body.password,
      user.password
    );
    if (!comparePassword) {
      return res.status(500).send({
        success: false,
        message: "Invalid Credentials",
      });
    }
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });
    return res.status(200).send({
      success: true,
      message: "Login Successfully",
      token,
      user: user ? safeUser(user) : null,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send({
      success: false,
      message: "Error In Login API",
    });
  }
};

//GET CURRENT USER
const currentUserController = async (req, res) => {
  try {
    const user = await userModel.findOne({ _id: req.body.userId });
    return res.status(200).send({
      success: true,
      message: "User Fetched Successfully",
      user: user ? safeUser(user) : null,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).send({
      success: false,
      message: "unable to get current user",
    });
  }
};

module.exports = { registerController, loginController, currentUserController };

