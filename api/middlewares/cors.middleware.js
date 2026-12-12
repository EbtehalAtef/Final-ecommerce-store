const cors = require("cors");
const allowedOrigins = process.env.ALLOWED_ORIGINS.split(",")
  .map((s) => s.trim().replace(/\/+$/, ""))
  .filter((s) => s);

const corsOptions = {
  origin: function (origin, cb) {
    if (!origin) return cb(null, true);
    if (allowedOrigins.includes(origin)) {
      return cb(null, true);
    } else {
      return cb(new Error("cors policy:Origin not allowed"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"],
};
module.exports = cors(corsOptions);
