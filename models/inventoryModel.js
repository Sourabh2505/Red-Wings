const mongoose = require("mongoose");

const inventorySchema = new mongoose.Schema(
  {
    demoExpiresAt: { type: Date, expires: 0 },
    movementKey: {type: String, select: false},
    request: { type: mongoose.Schema.Types.ObjectId, ref: "BloodRequest", unique: true, sparse: true },
    inventoryType: {
      type: String,
      required: [true, "inventory type require"],
      enum: ["in", "out"],
    },
    bloodGroup: {
      type: String,
      required: [true, "blood group is require"],
      enum: ["O+", "O-", "AB+", "AB-", "A+", "A-", "B+", "B-"],
    },
    quantity: {
      type: Number,
      required: [true, "blood quantity is required"],
      min: 1,
    },
    email: {
      type: String,
      required: [true, "Donar Email is Required"],
    },
    organisation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: [true, "organisation is require"],
    },
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: function () {
        return this.inventoryType === "out";
      },
    },
    donar: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: function () {
        return this.inventoryType === "in";
      },
    },
  },
  { timestamps: true }
);

inventorySchema.index({organisation:1,bloodGroup:1,inventoryType:1});
inventorySchema.index({organisation:1,movementKey:1},{unique:true,partialFilterExpression:{movementKey:{$type:"string"}}});
inventorySchema.index({hospital:1,createdAt:-1});
inventorySchema.index({donar:1,createdAt:-1});

module.exports = mongoose.model("Inventory", inventorySchema);
