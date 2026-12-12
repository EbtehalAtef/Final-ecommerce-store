const Setting = require("../models/setting.model");

const getCurrentSeason = async (session) => {
  const mySetting = await Setting.findOne({ key: "currentSeason" }).session(
    session || null,
  );
  return mySetting && mySetting.value ? mySetting.value : null;
};

const isInSeason = (product, currentSeason) => {
  return !currentSeason || !product.season || product.season === currentSeason;
};

const seasonFilter = (currentSeason) => {
  if (!currentSeason) {
    return {};
  }
  return {
    $or: [
      { season: currentSeason },
      { season: null },
      { season: { $exists: false } },
    ],
  };
};
module.exports = { getCurrentSeason, isInSeason, seasonFilter };
