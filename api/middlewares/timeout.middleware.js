const LIMIT_MS = 30000;
const READ_ONLY = ["GET", "HEAD"];

module.exports = (req, res, next) => {
  if (!READ_ONLY.includes(req.method)) {
    return next();
  }
  const timer = setTimeout(() => {
    if (!res.headersSent) {
      res
        .status(503)
        .json({
          error: "this page took too long to load. Reload it in a moment.",
        });
    }
  }, LIMIT_MS);
  if (timer.unref) {
    timer.unref();
  }
  const done = () => clearTimeout(timer);
  res.on("finish", done);
  res.on("close", done);
  next();
};
