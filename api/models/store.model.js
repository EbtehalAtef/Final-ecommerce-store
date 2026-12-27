const mongoose = require("mongoose");

const storeSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "store" },
    logo: { type: String, default: "" },
    storeName: { type: String, default: "" },
    contactEmail: { type: String, default: "" },
    contactPhone: { type: String, default: "" },
    contactAddress: { type: String, default: "" },
    heroTitle: { type: String, default: "" },
    heroText: { type: String, default: "" },
    heroImage: { type: String, default: "" },
    heroImageSummer: { type: String, default: "" },
    heroImageWinter: { type: String, default: "" },
  },
  {
    timestamps: true,
    _id: false,
  },
);
module.exports = mongoose.model("Store", storeSchema);
