const express = require("express");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const morgan = require("morgan");
const cors = require("cors");
const connectDB = require("./config/db");

//dot config
dotenv.config();



//rest object
const app = express();

//middlewares
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req,res,next)=>{
  res.set("X-Content-Type-Options","nosniff");
  res.set("X-Frame-Options","DENY");
  res.set("Referrer-Policy","no-referrer");
  res.set("Permissions-Policy","camera=(), microphone=(), geolocation=()");
  if(req.path.startsWith("/api/"))res.set("Cache-Control","no-store");
  next();
});
app.use(express.json({limit:"64kb"}));
if (process.env.NODE_ENV !== "production") app.use(cors());
app.use(morgan("dev"));

//routes
// 1 test route
app.use("/api/v1/workspace", require("./routes/workspaceRoutes"));
app.use("/api/v1/modules", require("./routes/moduleRoutes"));
app.use("/api/v1/auth", require("./routes/authRoutes"));
app.use("/api/v1/inventory", require("./routes/inventoryRoutes"));
app.use("/api/v1/analytics", require("./routes/analyticsRoutes"));
app.use("/api/v1/admin", require("./routes/adminRoutes"));

// Check database connectivity and serve the compiled React app.
app.get("/health", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ok" : "unavailable" });
});
app.use("/api", (req, res) => res.status(404).json({ success: false, message: "API route not found" }));
const clientBuild = path.join(__dirname, "client", "build");
if (fs.existsSync(path.join(clientBuild, "index.html"))) {
  app.use(express.static(clientBuild));
  app.get("*", (req, res) => res.sendFile(path.join(clientBuild, "index.html")));
}

//port
const PORT = process.env.PORT || 8080;

// Bind only after the database is ready.
async function start() {
  if (!process.env.MONGO_URL || !process.env.JWT_SECRET) {
    throw new Error("MONGO_URL and JWT_SECRET must be configured.");
  }
  await connectDB();
  // Finish index creation before accepting inventory operations.
  await Promise.all([
    require("./models/userModel").init(),require("./models/inventoryModel").init(),
    require("./models/requestModel").init(),require("./models/auditModel").init(),
    require("./models/unitModel").init(),require("./models/campModel").init(),require("./models/bookingModel").init()
  ]);
  const server=app.listen(PORT, "0.0.0.0", () => console.log(`Red Wings listening on port ${PORT}`));
  let closing=false;
  const shutdown=()=>{if(closing)return;closing=true;server.close(async()=>{await mongoose.disconnect();process.exit(0);});setTimeout(()=>process.exit(1),25000).unref();};
  process.once("SIGTERM",shutdown);process.once("SIGINT",shutdown);
}
start().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exit(1);
});
