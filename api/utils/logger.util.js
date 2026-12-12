const { createLogger, format, transports } = require("winston");
const path = require("path");

const logsFolder = path.join(__dirname, "..", "logs");

const logger = createLogger({
  level: process.env.ENV_STAGE === "development" ? "debug" : "info",
  format: format.combine(
    format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    format.errors({ stack: true }),
    format.printf(({ timestamp, level, message, stack }) => {
      return `${timestamp} | ${level.toUpperCase()} | ${message} ${stack ? `\n${stack}` : ""}`;
    }),
  ),
  transports: [
    new transports.Console(),
    new transports.File({
      filename: path.join(logsFolder, "error.log"),
      level: "error",
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
    new transports.File({
      filename: path.join(logsFolder, "combined.log"),
      maxsize: 5 * 1024 * 1024,
      maxFiles: 5,
    }),
  ],
});
module.exports = logger;
