const {
  createBackup,
  restoreDatabase,
} = require("../services/database.service");
const { record } = require("../utils/audit.util");
const logger = require("../utils/logger.util");
const asyncError = require("../utils/catchAsync.util");

exports.createBackup = asyncError(async (req, res) => {
  const folderName = await createBackup();
  logger.info(`backup ${folderName} created by admin ${req.user._id}`);
  await record(req.user, {
    action: "BACKUP_CREATED",
    entity: "Database",
    entityName: folderName,
  });
  res.status(201).json({ message: "backup created", data: folderName });
});

exports.restoreDB = asyncError(async (req, res) => {
  logger.info(
    `restore of ${req.body.folderName} requested by admin ${req.user._id}`,
  );
  await restoreDatabase(req.body.folderName);
  await record(req.user, {
    action: "DATABASE_RESTORED",
    entity: "Database",
    entityName: req.body.folderName,
  });
  res.status(200).json({ message: "database restored" });
});
