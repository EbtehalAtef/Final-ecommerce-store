const fields = ["country", "governorate", "area", "street"];

const formatAddress = (a) => {
  const parts = [a.street, a.area, a.governorate, a.country].filter((p) => p);
  let text = parts.join(", ");
  if (a.floor) {
    text = text + " - Floor " + a.floor;
  }
  return text;
};

module.exports = { fields, formatAddress };
