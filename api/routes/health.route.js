const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

router.get("/", (req, res) =>
  res
    .status(200)
    .json({ status: "ok", uptimeSeconds: Math.round(process.uptime()) }),
);

router.get("/ready", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      throw new Error("not connected");
    }
    await Promise.race([
      mongoose.connection.db.admin().ping(),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("timeout")), 2000).unref(),
      ),
    ]);
    res.status(200).json({ status: "ok", database: "up" });
  } catch (err) {
    res.status(503).json({ status: "unavailable", database: "down" });
  }
});
module.exports = router;
