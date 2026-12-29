const Setting = require("../models/setting.model");
const AppError = require("../utils/appError.util");

const KEY = "shippingZones";

const DEFAULT_ZONES = [
  {
    governorate: "القاهرة",
    governorateEn: "Cairo",
    fee: 50,
    etaFrom: 2,
    etaTo: 3,
  },
  {
    governorate: "الجيزة",
    governorateEn: "Giza",
    fee: 50,
    etaFrom: 2,
    etaTo: 3,
  },
  {
    governorate: "القليوبية",
    governorateEn: "Qalyubia",
    fee: 50,
    etaFrom: 2,
    etaTo: 3,
  },
  {
    governorate: "الإسكندرية",
    governorateEn: "Alexandria",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "البحيرة",
    governorateEn: "Beheira",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "الغربية",
    governorateEn: "Gharbia",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "المنوفية",
    governorateEn: "Monufia",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "الشرقية",
    governorateEn: "Sharqia",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "الدقهلية",
    governorateEn: "Dakahlia",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "كفر الشيخ",
    governorateEn: "Kafr El Sheikh",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "دمياط",
    governorateEn: "Damietta",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "بورسعيد",
    governorateEn: "Port Said",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "الإسماعيلية",
    governorateEn: "Ismailia",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "السويس",
    governorateEn: "Suez",
    fee: 60,
    etaFrom: 3,
    etaTo: 4,
  },
  {
    governorate: "الفيوم",
    governorateEn: "Fayoum",
    fee: 75,
    etaFrom: 4,
    etaTo: 6,
  },
  {
    governorate: "بني سويف",
    governorateEn: "Beni Suef",
    fee: 75,
    etaFrom: 4,
    etaTo: 6,
  },
  {
    governorate: "المنيا",
    governorateEn: "Minya",
    fee: 75,
    etaFrom: 4,
    etaTo: 6,
  },
  {
    governorate: "أسيوط",
    governorateEn: "Assiut",
    fee: 75,
    etaFrom: 4,
    etaTo: 6,
  },
  {
    governorate: "سوهاج",
    governorateEn: "Sohag",
    fee: 75,
    etaFrom: 4,
    etaTo: 6,
  },
  { governorate: "قنا", governorateEn: "Qena", fee: 75, etaFrom: 4, etaTo: 6 },
  {
    governorate: "الأقصر",
    governorateEn: "Luxor",
    fee: 75,
    etaFrom: 4,
    etaTo: 6,
  },
  {
    governorate: "أسوان",
    governorateEn: "Aswan",
    fee: 75,
    etaFrom: 4,
    etaTo: 6,
  },
  {
    governorate: "البحر الأحمر",
    governorateEn: "Red Sea",
    fee: 90,
    etaFrom: 5,
    etaTo: 8,
  },
  {
    governorate: "جنوب سيناء",
    governorateEn: "South Sinai",
    fee: 90,
    etaFrom: 5,
    etaTo: 8,
  },
  {
    governorate: "شمال سيناء",
    governorateEn: "North Sinai",
    fee: 90,
    etaFrom: 5,
    etaTo: 8,
  },
  {
    governorate: "مطروح",
    governorateEn: "Matrouh",
    fee: 90,
    etaFrom: 5,
    etaTo: 8,
  },
  {
    governorate: "الوادي الجديد",
    governorateEn: "New Valley",
    fee: 90,
    etaFrom: 5,
    etaTo: 8,
  },
];

const DEFAULT_FALLBACK = { fee: 70, etaFrom: 4, etaTo: 7 };
const DEFAULT_FREE_OVER = 0;
const DEFAULT_WEIGHT = { isActive: false, includedKg: 0, perKg: 0, maxFee: 0 };
const DEFAULT_INTERNATIONAL = { isActive: false, countries: [] };

const round2 = (n) => Math.round(n * 100) / 100;

const normalize = (value) =>
  String(value || "")
    .trim()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/^محافظة\s+/, "")
    .replace(/^ال/, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .toLowerCase();

const cleanNumber = (value, name, max) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw new AppError(`${name} must be a number from 0 to ${max}`, 400);
  }
  return round2(n);
};

const validate = (body) => {
  const zones = Array.isArray(body.zones) ? body.zones : null;
  if (!zones || zones.length === 0 || zones.length > 60) {
    throw new AppError("zones must be a list of 1 to 60 governorates", 400);
  }
  const seen = new Set();
  const cleanZones = zones.map((row) => {
    const governorate = String((row && row.governorate) || "").trim();
    if (governorate.length < 2 || governorate.length > 60) {
      throw new AppError("every zone needs a governorate name", 400);
    }
    const key = normalize(governorate);
    if (seen.has(key)) {
      throw new AppError(`${governorate} is written twice`, 400);
    }
    seen.add(key);
    const etaFrom = cleanNumber(row.etaFrom, "etaFrom", 60);
    const etaTo = cleanNumber(row.etaTo, "etaTo", 60);
    if (etaTo < etaFrom) {
      throw new AppError(
        `${governorate}: the last day is before the first day`,
        400,
      );
    }
    return {
      governorate,
      governorateEn: String((row && row.governorateEn) || "")
        .trim()
        .slice(0, 60),
      fee: cleanNumber(row.fee, "fee", 100000),
      etaFrom,
      etaTo,
    };
  });
  const fallback = body.fallback || DEFAULT_FALLBACK;
  const cleanFallback = {
    fee: cleanNumber(fallback.fee, "the fallback fee", 100000),
    etaFrom: cleanNumber(fallback.etaFrom, "the fallback first day", 60),
    etaTo: cleanNumber(fallback.etaTo, "the fallback last day", 60),
  };
  if (cleanFallback.etaTo < cleanFallback.etaFrom) {
    throw new AppError("the fallback last day is before the first day", 400);
  }
  const freeOver = cleanNumber(
    body.freeOver === undefined ||
      body.freeOver === null ||
      body.freeOver === ""
      ? DEFAULT_FREE_OVER
      : body.freeOver,
    "freeOver",
    1000000,
  );
  const weightBody = body.weight || {};
  const cleanWeight = {
    isActive: weightBody.isActive === true || weightBody.isActive === "true",
    includedKg: cleanNumber(
      weightBody.includedKg === undefined || weightBody.includedKg === ""
        ? DEFAULT_WEIGHT.includedKg
        : weightBody.includedKg,
      "the weight included in the fee",
      1000,
    ),
    perKg: cleanNumber(
      weightBody.perKg === undefined || weightBody.perKg === ""
        ? DEFAULT_WEIGHT.perKg
        : weightBody.perKg,
      "the price of every extra kilo",
      100000,
    ),
    maxFee: cleanNumber(
      weightBody.maxFee === undefined || weightBody.maxFee === ""
        ? DEFAULT_WEIGHT.maxFee
        : weightBody.maxFee,
      "the most the weight can add",
      100000,
    ),
  };
  const internationalBody = body.international || {};
  const rowsIn = Array.isArray(internationalBody.countries)
    ? internationalBody.countries
    : [];
  if (rowsIn.length > 60) {
    throw new AppError("60 countries at most", 400);
  }
  const seenCountries = new Set();
  const cleanCountries = rowsIn.map((row) => {
    const country = String((row && row.country) || "").trim();
    if (country.length < 2 || country.length > 60) {
      throw new AppError("every country needs a name", 400);
    }
    if (normalize(country) === normalize("Egypt")) {
      throw new AppError(
        "Egypt is already covered by the governorate prices",
        400,
      );
    }
    const key = normalize(country);
    if (seenCountries.has(key)) {
      throw new AppError(country + " is written twice", 400);
    }
    seenCountries.add(key);
    const etaFrom = cleanNumber(row.etaFrom, "the first day", 120);
    const etaTo = cleanNumber(row.etaTo, "the last day", 120);
    if (etaTo < etaFrom) {
      throw new AppError(
        country + ": the last day is before the first day",
        400,
      );
    }
    return {
      country,
      countryEn: String((row && row.countryEn) || "")
        .trim()
        .slice(0, 60),
      fee: cleanNumber(row.fee, "the shipping price", 100000),
      etaFrom,
      etaTo,
    };
  });
  const cleanInternational = {
    isActive:
      internationalBody.isActive === true ||
      internationalBody.isActive === "true",
    countries: cleanCountries,
  };
  return {
    zones: cleanZones,
    fallback: cleanFallback,
    freeOver,
    weight: cleanWeight,
    international: cleanInternational,
  };
};

const getShipping = async (session) => {
  const row = await Setting.findOne({ key: KEY }).session(session || null);
  if (!row || !row.value) {
    return {
      zones: DEFAULT_ZONES,
      fallback: DEFAULT_FALLBACK,
      freeOver: DEFAULT_FREE_OVER,
      weight: DEFAULT_WEIGHT,
      international: DEFAULT_INTERNATIONAL,
    };
  }
  try {
    const parsed = JSON.parse(row.value);
    return validate(parsed);
  } catch (err) {
    return {
      zones: DEFAULT_ZONES,
      fallback: DEFAULT_FALLBACK,
      freeOver: DEFAULT_FREE_OVER,
      weight: DEFAULT_WEIGHT,
      international: DEFAULT_INTERNATIONAL,
    };
  }
};

const saveShipping = async (body) => {
  const clean = validate(body);
  await Setting.updateOne(
    { key: KEY },
    { value: JSON.stringify(clean) },
    { upsert: true },
  );
  return clean;
};

const findZone = (config, governorate) => {
  const wanted = normalize(governorate);
  if (!wanted) {
    return null;
  }
  return (
    config.zones.find(
      (z) =>
        normalize(z.governorate) === wanted ||
        (z.governorateEn && normalize(z.governorateEn) === wanted),
    ) || null
  );
};

const isEgypt = (country) => {
  const wanted = normalize(country);
  return wanted === "" || wanted === normalize("Egypt") || wanted === "eg";
};

const findCountry = (config, country) => {
  const wanted = normalize(country);
  if (!wanted) {
    return null;
  }
  const list = (config.international && config.international.countries) || [];
  return (
    list.find(
      (row) =>
        normalize(row.country) === wanted ||
        (row.countryEn && normalize(row.countryEn) === wanted),
    ) || null
  );
};

const quote = (config, governorate, subtotal, weightKg, country) => {
  const zone = findZone(config, governorate);
  const base = zone || config.fallback;
  const free =
    Number(config.freeOver) > 0 && round2(subtotal) >= Number(config.freeOver);
  const rules = config.weight || DEFAULT_WEIGHT;
  const abroad = !isEgypt(country);
  const abroadRow = abroad ? findCountry(config, country) : null;
  if (abroad) {
    const wanted = String(country || "").trim();
    const refuse = (message) => ({
      zone: "",
      known: false,
      available: false,
      message,
      fee: 0,
      etaFrom: 0,
      etaTo: 0,
      free: false,
      outsideEgypt: true,
      country: wanted,
      weightKg: 0,
      weightExtra: 0,
    });
    if (!config.international || !config.international.isActive) {
      return refuse("we do not ship outside Egypt yet");
    }
    if (!abroadRow) {
      return refuse("we do not ship to " + wanted + " yet");
    }
  }
  const kg = round2(Math.max(0, Number(weightKg) || 0));
  const included = Number(rules.includedKg || 0);
  let weightExtra = 0;
  if (rules.isActive && kg > included) {
    // every kilo or part of a kilo above the included weight costs perKg
    weightExtra = round2(
      Math.ceil(round2(kg - included)) * Number(rules.perKg || 0),
    );
    const cap = Number(rules.maxFee || 0);
    if (cap > 0 && weightExtra > cap) {
      weightExtra = round2(cap);
    }
  }
  if (free) {
    weightExtra = 0;
  }
  if (abroadRow) {
    // outside Egypt: the country price, and the free-over rule stays inside Egypt
    return {
      zone: abroadRow.country,
      known: true,
      available: true,
      message: "",
      fee: round2(Number(abroadRow.fee) + weightExtra),
      etaFrom: abroadRow.etaFrom,
      etaTo: abroadRow.etaTo,
      free: false,
      outsideEgypt: true,
      country: abroadRow.country,
      weightKg: kg,
      weightExtra,
    };
  }
  return {
    zone: zone ? zone.governorate : "",
    known: !!zone,
    available: true,
    message: "",
    fee: free ? 0 : round2(Number(base.fee) + weightExtra),
    etaFrom: base.etaFrom,
    etaTo: base.etaTo,
    free,
    outsideEgypt: false,
    country: "",
    weightKg: kg,
    weightExtra,
  };
};

module.exports = {
  KEY,
  DEFAULT_ZONES,
  DEFAULT_FALLBACK,
  DEFAULT_FREE_OVER,
  DEFAULT_WEIGHT,
  DEFAULT_INTERNATIONAL,
  getShipping,
  saveShipping,
  quote,
  findZone,
  findCountry,
  isEgypt,
  normalize,
};
