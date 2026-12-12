const logger = require("../utils/logger.util");

module.exports = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  err.statusCode = err.statusCode || 500;
  err.status = err.status || "error";
  const info = `Error occured | ${req.method} ${req.originalUrl} : ${err.message}`;
  const customerProblem =
    ["ValidationError", "CastError", "VersionError", "MulterError"].includes(
      err.name,
    ) ||
    err.code === 11000 ||
    err.message === "only images allowed" ||
    err.type === "entity.parse.failed" ||
    err.type === "entity.too.large";
  if ((err.isOperational && err.statusCode < 500) || customerProblem) {
    logger.warn(info);
  } else {
    logger.error(info, {
      stack: err.stack,
      user: req.user?._id,
      statusCode: err.statusCode,
    });
  }

  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "the image is bigger than 2MB" });
  }
  if (err.name === "MulterError" || err.message === "only images allowed") {
    return res
      .status(400)
      .json({
        error:
          err.message === "only images allowed"
            ? "only images allowed (jpg, jpeg, png, webp)"
            : "the image could not be uploaded",
      });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ error: "the data sent is too big" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "the data sent is not valid JSON" });
  }
  if (err.message === "cors policy:Origin not allowed") {
    return res
      .status(403)
      .json({ error: "this website is not allowed to use the API" });
  }

  let statusCode;
  let message;
  let fields;
  if (err.isOperational) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err.code === 11000) {
    statusCode = 400;
    message =
      "this value is already used: " +
      Object.keys(err.keyPattern || {}).join(", ");
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "invalid id or value";
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = err.message;
    fields = {};
    for (const key of Object.keys(err.errors || {})) {
      fields[key] = err.errors[key].message;
    }
  } else if (err.name === "VersionError") {
    statusCode = 409;
    message =
      "this data was changed at the same moment (another tab?). Reload and try again";
  } else {
    statusCode = 500;
    message = "something went wrong";
  }
  const body = { error: message };
  if (fields) {
    body.fields = fields;
  }
  if (err.data) {
    body.data = err.data;
  }
  if (err.currentStock !== undefined) {
    body.currentStock = err.currentStock;
  }
  if (process.env.ENV_STAGE === "development") {
    body.stack = err.stack;
  }
  res.status(statusCode).json(body);
};
