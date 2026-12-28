const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const KEY = "sizeGuide";

const DEFAULT_ROWS = [
  { size: "S", chest: "86-90", waist: "66-70", hip: "90-94", length: "60" },
  { size: "M", chest: "90-94", waist: "70-74", hip: "94-98", length: "62" },
  { size: "L", chest: "94-100", waist: "74-80", hip: "98-104", length: "64" },
  {
    size: "XL",
    chest: "100-106",
    waist: "80-86",
    hip: "104-110",
    length: "66",
  },
];

const text = (value, name, max) => {
  const clean = String(
    value === undefined || value === null ? "" : value,
  ).trim();
  if (clean.length > max) {
    throw new AppError(name + " is too long", 400);
  }
  return clean;
};

const validate = (body) => {
  const rows = Array.isArray(body && body.rows) ? body.rows : null;
  if (!rows || rows.length > 40) {
    throw new AppError("rows must be a list of at most 40 sizes", 400);
  }
  const unit = String((body && body.unit) || "cm")
    .trim()
    .toLowerCase();
  if (!["cm", "inch"].includes(unit)) {
    throw new AppError("unit must be cm or inch", 400);
  }
  const seen = new Set();
  const clean = rows.map((row) => {
    const size = text(row && row.size, "the size", 20);
    if (!size) {
      throw new AppError("every row needs a size", 400);
    }
    if (seen.has(size.toLowerCase())) {
      throw new AppError(`${size} is written twice`, 400);
    }
    seen.add(size.toLowerCase());
    return {
      size,
      chest: text(row.chest, "chest", 20),
      waist: text(row.waist, "waist", 20),
      hip: text(row.hip, "hip", 20),
      length: text(row.length, "length", 20),
    };
  });
  return {
    unit,
    note: text(body && body.note, "the note", 300),
    rows: clean,
  };
};

const getSizeGuide = async (session) => {
  const row = await Setting.findOne({ key: KEY }).session(session || null);
  if (!row || !row.value) {
    return { unit: "cm", note: "", rows: DEFAULT_ROWS };
  }
  try {
    return validate(JSON.parse(row.value));
  } catch (err) {
    return { unit: "cm", note: "", rows: DEFAULT_ROWS };
  }
};

const saveSizeGuide = async (body) => {
  const clean = validate(body);
  await Setting.updateOne(
    { key: KEY },
    { value: JSON.stringify(clean) },
    { upsert: true },
  );
  return clean;
};

module.exports = { KEY, DEFAULT_ROWS, getSizeGuide, saveSizeGuide };
