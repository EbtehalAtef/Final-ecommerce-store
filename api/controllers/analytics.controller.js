const service = require("../services/analytics.service");
const asyncError = require("../utils/catchAsync.util");
const { record: audit } = require("../utils/audit.util");

exports.hit = asyncError(async (req, res) => {
  const data = await service.record(req.body && req.body.path);
  res.status(201).json({ message: "counted", data });
});

exports.summary = asyncError(async (req, res) => {
  res.status(200).json({
    message: "visits",
    data: await service.summary({ days: req.query.days }),
  });
});

exports.getTracking = asyncError(async (req, res) => {
  res
    .status(200)
    .json({ message: "tracking", data: await service.getTracking() });
});

exports.setTracking = asyncError(async (req, res) => {
  const data = await service.saveTracking(req.body);
  await audit(req.user, {
    action: "TRACKING_CHANGED",
    entity: "Setting",
    entityName: service.TRACKING_KEY,
    to: data.measurementId || "(empty)",
  });
  res.status(200).json({ message: "tracking saved", data });
});
