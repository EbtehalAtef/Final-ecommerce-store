const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema(
  {
    user: { type: String, required: true },
    label: { type: String, required: true },
    country: { type: String, required: true, trim: true, maxlength: 100 },
    governorate: { type: String, required: true, trim: true, maxlength: 100 },
    area: { type: String, required: true, trim: true, maxlength: 100 },
    street: { type: String, required: true, trim: true, maxlength: 200 },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: "",
      validate: {
        validator: (v) =>
          v === "" ||
          (/^\+?[0-9][0-9 -]*$/.test(v) && v.replace(/\D/g, "").length >= 6),
        message: "mobile number is not valid (digits only, 6 digits at least)",
      },
    },
    floor: { type: String, trim: true, maxlength: 20, default: "" },
    isDefault: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  },
);
addressSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { isDefault: true } },
);
module.exports = mongoose.model("Address", addressSchema);
