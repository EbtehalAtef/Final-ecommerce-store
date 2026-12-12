const service = require("../services/inventory.service");
const asyncError = require("../utils/catchAsync.util");

exports.addMovement = asyncError(async (req, res) => {
  const { movement, repeated } = await service.addMovement({
    admin: req.user,
    body: req.body,
    key: req.get("Idempotency-Key"),
  });
  if (repeated) {
    return res
      .status(200)
      .json({ message: "this adjustment was already saved", data: movement });
  }
  res.status(201).json({ message: "stock movement saved", data: movement });
});

exports.getMovements = asyncError(async (req, res) => {
  const answer = await service.movements(req.query);
  res.status(200).json({ message: "stock movements", ...answer });
});

exports.getLowStock = asyncError(async (req, res) => {
  const answer = await service.lowStock(req.query);
  res.status(200).json({ message: "low stock", ...answer });
});

exports.getReconciliation = asyncError(async (req, res) => {
  const answer = await service.reconciliation();
  res.status(200).json({ message: "stock reconciliation", data: answer });
});
