const AuditLog = require("../models/audit.model");
const { getPaging } = require("../config/paging");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");

exports.getAuditLog = asyncError(async (req, res) => {
  const filter = {};
  if (req.query.action !== undefined) {
    if (
      typeof req.query.action !== "string" ||
      !AuditLog.actions.includes(req.query.action)
    ) {
      throw new AppError("action is not valid", 400);
    }
    filter.action = req.query.action;
  }
  if (req.query.entityId !== undefined) {
    if (
      typeof req.query.entityId !== "string" ||
      !/^[a-f0-9]{24}$/.test(req.query.entityId)
    ) {
      throw new AppError("entityId is not valid", 400);
    }
    filter.entityId = req.query.entityId;
  }
  const paging = getPaging(req.query, 20, 100);
  const total = await AuditLog.countDocuments(filter);
  const data = await AuditLog.find(filter)
    .sort("-createdAt -_id")
    .skip(paging.skip)
    .limit(paging.limit);
  res
    .status(200)
    .json({
      message: "audit log",
      data,
      page: paging.page,
      pages: Math.max(1, Math.ceil(total / paging.limit)),
      total,
      actions: AuditLog.actions,
    });
});
