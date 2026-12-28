const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const KEY = "walletTransfer";
const DEFAULT = { vodafone: "", instapay: "", note: "" };

const clean = (value, name, max) => {
  if (value === undefined || value === null) {
    return "";
  }
  if (typeof value !== "string") {
    throw new AppError(name + " must be text", 400);
  }
  const text = value.trim();
  if (text.length > max) {
    throw new AppError(name + " is too long", 400);
  }
  return text;
};

const getWallet = async (session) => {
  const row = await Setting.findOne({ key: KEY }).session(session || null);
  if (!row || !row.value) {
    return { ...DEFAULT };
  }
  try {
    const parsed = JSON.parse(row.value);
    return {
      vodafone: String(parsed.vodafone || ""),
      instapay: String(parsed.instapay || ""),
      note: String(parsed.note || ""),
    };
  } catch (err) {
    return { ...DEFAULT };
  }
};

const saveWallet = async (body) => {
  const clean_ = {
    vodafone: clean(body.vodafone, "the Vodafone Cash number", 40),
    instapay: clean(body.instapay, "the InstaPay address", 80),
    note: clean(body.note, "the note", 300),
  };
  await Setting.updateOne(
    { key: KEY },
    { value: JSON.stringify(clean_) },
    { upsert: true },
  );
  return clean_;
};

module.exports = { KEY, DEFAULT, getWallet, saveWallet };
