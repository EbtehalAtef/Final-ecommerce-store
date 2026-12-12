const Setting = require("../models/setting.model");

const getTaxRate = async (session) => {
  const mySetting = await Setting.findOne({ key: "taxRate" }).session(
    session || null,
  );
  const rate = mySetting ? Number(mySetting.value) : 0;
  return Number.isFinite(rate) ? rate : 0;
};
const round2 = (n) => Math.round(n * 100) / 100;
const calcPrice = (subtotal, taxRate) => {
  const sub = round2(subtotal);
  const tax = round2((sub * taxRate) / 100);
  return { subtotal: sub, taxRate, tax, grandTotal: round2(sub + tax) };
};
const splitMoney = (totalPiasters, weights) => {
  const out = weights.map(() => 0);
  const sum = weights.reduce((s, w) => s + w, 0);
  if (sum <= 0 || totalPiasters <= 0) {
    return out;
  }
  const exact = weights.map((w) => (totalPiasters * w) / sum);
  let used = 0;
  exact.forEach((e, i) => {
    out[i] = Math.floor(e);
    used += out[i];
  });
  let rest = totalPiasters - used;
  const byFraction = exact
    .map((e, i) => ({ i, frac: e - Math.floor(e) }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < byFraction.length && rest > 0; k++) {
    out[byFraction[k].i]++;
    rest--;
  }
  return out;
};
module.exports = { getTaxRate, calcPrice, round2, splitMoney };
