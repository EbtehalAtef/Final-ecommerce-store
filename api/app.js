const express = require("express");
const helmet = require("helmet");
const path = require("path");
const app = express();

app.disable("x-powered-by");
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: "no-referrer" },
  }),
);

const trustProxy = (process.env.TRUST_PROXY || "").trim().toLowerCase();
if (
  trustProxy === "" ||
  trustProxy === "false" ||
  trustProxy === "off" ||
  trustProxy === "0"
) {
  app.set("trust proxy", false);
} else if (/^[0-9]+$/.test(trustProxy)) {
  app.set("trust proxy", Number(trustProxy));
} else if (trustProxy === "true") {
  app.set("trust proxy", true);
} else {
  app.set("trust proxy", trustProxy);
}

app.use("/health", require("./routes/health.route"));
app.use("/sitemap.xml", require("./routes/sitemap.route"));
app.use(require("./middlewares/cors.middleware"));
app.use(express.json());
app.use((req, res, next) => {
  if (req.body === undefined) {
    req.body = {};
  }
  next();
});
app.use(require("./middlewares/csrf.middleware"));
app.use(require("./middlewares/timeout.middleware"));
app.use("/files", express.static(path.join(__dirname, "uploads")));

const { apiLimiter } = require("./middlewares/ratelimit.middleware");
app.use("/api/v1", apiLimiter);

for (const myModule of require("./modules")) {
  app.use(myModule.path, myModule.router);
}

const AppError = require("./utils/appError.util");
app.use((req, res, next) => {
  next(new AppError("route not found", 404));
});
app.use(require("./middlewares/errorHandler.middleware"));
module.exports = app;
