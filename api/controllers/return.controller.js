const service = require("../services/return.service");
const asyncError = require("../utils/catchAsync.util");

exports.addReturn = asyncError(async (req, res) => {
  const { returnRequest, repeated } = await service.addReturn({
    userId: req.user._id,
    body: req.body,
    key: req.get("Idempotency-Key"),
  });
  if (repeated) {
    return res.status(200).json({
      message: "this return request was already sent",
      data: returnRequest,
    });
  }
  res.status(201).json({
    message: "return request sent, waiting for the store",
    data: returnRequest,
  });
});

exports.getMyReturns = asyncError(async (req, res) => {
  const answer = await service.myReturns({
    userId: req.user._id,
    query: req.query,
  });
  res.status(200).json({ message: "my returns", ...answer });
});

exports.getAllReturns = asyncError(async (req, res) => {
  const answer = await service.allReturns(req.query);
  res.status(200).json({ message: "all returns", ...answer });
});

exports.updateReturnStatus = asyncError(async (req, res) => {
  const data = await service.updateStatus({
    admin: req.user,
    returnId: req.params.id,
    body: req.body,
  });
  res.status(200).json({ message: "return updated", data });
});

exports.setPickup = asyncError(async (req, res) => {
  const data = await service.setPickup({
    admin: req.user,
    returnId: req.params.id,
    body: req.body,
  });
  res.status(200).json({ message: "pickup saved", data });
});
