const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "email is not valid"],
    },
    password: {
      type: String,
      required: true,
      select: false,
      minlength: [8, "password must be at least 8 characters"],
      validate: {
        validator: (v) =>
          /[0-9]/.test(v) &&
          /[A-Z]/.test(v) &&
          /[a-z]/.test(v) &&
          /[^a-zA-Z0-9]/.test(v),
        message:
          "password must have a number, an upper and a lower letter and a special character",
      },
    },
    phone: String,
    passwordChangedAt: Date,
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    resetRequestedAt: { type: Date, select: false },
    sessionChanges: { type: Number, default: 0 },
    wishlistChanges: { type: Number, default: 0 },
    recentlyViewed: { type: [String], default: [] },
    role: {
      type: String,
      enum: ["admin", "manager", "user"],
      default: "user",
    },
    permissions: { type: [String], default: [] },
    points: { type: Number, default: 0, min: 0 },
    referralCode: { type: String, default: "", uppercase: true, trim: true },
    referredBy: { type: String, default: "" },
    referralRewarded: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date, default: null },
    newsletter: { type: Boolean, default: true },
    newsletterToken: { type: String, default: "", select: false },
    verifyTokenHash: { type: String, default: "", select: false },
    verifyTokenExpires: { type: Date, default: null, select: false },
  },
  {
    timestamps: true,
  },
);

userSchema.index(
  { referralCode: 1 },
  { unique: true, partialFilterExpression: { referralCode: { $gt: "" } } },
);

userSchema.pre("save", async function () {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 13);
  }
});

userSchema.methods.isCorrectPassword = async function (inputPassword) {
  return await bcrypt.compare(inputPassword, this.password);
};
module.exports = mongoose.model("User", userSchema);
