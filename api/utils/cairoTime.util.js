const cairoOffsetMinutes = (date) => {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    timeZoneName: "longOffset",
  })
    .formatToParts(date)
    .find((p) => p.type === "timeZoneName").value;
  const m = part.match(/GMT([+-])(\d\d):(\d\d)/);
  return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
};
const cairoMidnight = (day) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return new Date("x");
  }
  const asUtc = new Date(day + "T00:00:00.000Z");
  if (isNaN(asUtc) || asUtc.toISOString().slice(0, 10) !== day) {
    return new Date("x");
  }
  let result = new Date(asUtc.getTime() - cairoOffsetMinutes(asUtc) * 60000);
  result = new Date(asUtc.getTime() - cairoOffsetMinutes(result) * 60000);
  return result;
};

module.exports = { cairoOffsetMinutes, cairoMidnight };
