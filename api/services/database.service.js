const { execFile } = require("child_process");
const { promisify } = require("util");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");
const AppError = require("../utils/appError.util");
const logger = require("../utils/logger.util");

const run = promisify(execFile);
const backupsRoot = path.join(__dirname, "..", "backups");
const uploadsFolder = path.join(__dirname, "..", "uploads");

const emptyFolder = (folder) => {
  if (!fs.existsSync(folder)) {
    return;
  }
  for (const name of fs.readdirSync(folder)) {
    fs.rmSync(path.join(folder, name), { recursive: true, force: true });
  }
};

const copyFolder = async (from, to) => {
  try {
    await fs.promises.cp(from, to, { recursive: true });
  } catch (err) {
    logger.error(`copy of images failed: ${err.message}`);
    throw new AppError(
      "copying the images folder failed (the details are in the log file)",
      500,
    );
  }
};

const hidePassword = (text) =>
  String(text || "").replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1***@");

const runTool = async (tool, args) => {
  try {
    await run(tool, args, { maxBuffer: 50 * 1024 * 1024 });
  } catch (err) {
    logger.error(`${tool} failed: ${hidePassword(err.stderr || err.message)}`);
    if (err.code === "ENOENT" || err.code === "EACCES") {
      throw new AppError(
        `${tool} is not installed on the server, or can not run (install MongoDB Database Tools)`,
        500,
      );
    }
    throw new AppError(`${tool} failed (the details are in the log file)`, 500);
  }
};

let restoring = false;

const createBackup = async (prefix = "backup") => {
  const timeStamp = new Date().toISOString().replace(/[:.]/g, "-");
  const folderName = `${prefix}-${timeStamp}`;
  const backupFolder = path.join(backupsRoot, folderName);
  fs.mkdirSync(backupFolder, { recursive: true });
  try {
    await runTool("mongodump", [
      `--uri=${process.env.DATABASE_URI}`,
      `--out=${backupFolder}`,
      "--gzip",
    ]);
    if (fs.existsSync(uploadsFolder)) {
      await copyFolder(uploadsFolder, path.join(backupFolder, "uploads"));
    }
  } catch (err) {
    fs.rmSync(backupFolder, { recursive: true, force: true });
    throw err;
  }
  return folderName;
};
exports.createBackup = createBackup;

exports.restoreDatabase = async (folderName) => {
  if (typeof folderName !== "string" || !/^backup-[\w-]+$/.test(folderName)) {
    throw new AppError("invalid backup folder name", 400);
  }
  const backupPath = path.join(backupsRoot, folderName, process.env.DB_NAME);
  if (!fs.existsSync(backupPath)) {
    throw new AppError("backup not found", 404);
  }
  if (restoring) {
    throw new AppError(
      "another restore is running now, wait until it finishes",
      409,
    );
  }
  restoring = true;
  let safetyCopy;
  try {
    safetyCopy = await createBackup("backup-pre-restore");
    logger.info(`restore started: ${folderName} (safety copy: ${safetyCopy})`);
    const names = fs
      .readdirSync(backupPath)
      .filter((f) => f.endsWith(".bson.gz") || f.endsWith(".bson"))
      .map((f) => f.replace(/\.bson(\.gz)?$/, ""));
    if (names.length > 0 && mongoose.connection.readyState === 1) {
      const now = await mongoose.connection.db
        .listCollections({}, { nameOnly: true })
        .toArray();
      for (const c of now) {
        if (!c.name.startsWith("system.") && !names.includes(c.name)) {
          await mongoose.connection.db.dropCollection(c.name);
        }
      }
    }
    await runTool("mongorestore", [
      `--uri=${process.env.DATABASE_URI}`,
      "--drop",
      "--gzip",
      backupPath,
    ]);
    const savedImages = path.join(backupsRoot, folderName, "uploads");
    fs.mkdirSync(uploadsFolder, { recursive: true });
    emptyFolder(uploadsFolder);
    if (fs.existsSync(savedImages)) {
      await copyFolder(savedImages, uploadsFolder);
    }
    logger.info(`restore finished: ${folderName}`);
  } catch (err) {
    logger.error(
      `restore of ${folderName} failed: ${err.message}. Rolling back to ${safetyCopy || "(no safety copy was made)"}`,
    );
    if (!safetyCopy) {
      throw err;
    }
    try {
      await runTool("mongorestore", [
        `--uri=${process.env.DATABASE_URI}`,
        "--drop",
        "--gzip",
        path.join(backupsRoot, safetyCopy, process.env.DB_NAME),
      ]);
      const safetyImages = path.join(backupsRoot, safetyCopy, "uploads");
      fs.mkdirSync(uploadsFolder, { recursive: true });
      emptyFolder(uploadsFolder);
      if (fs.existsSync(safetyImages)) {
        await copyFolder(safetyImages, uploadsFolder);
      }
    } catch (rollbackErr) {
      logger.error(
        `ROLLBACK FAILED: the data from before the restore is in backups/${safetyCopy}`,
      );
      throw new AppError(
        `restore failed AND the automatic rollback failed. Your data from before the restore is saved in backups/${safetyCopy}: restore that folder by hand`,
        500,
      );
    }
    logger.info(
      `rollback finished: the database is back to how it was before the restore`,
    );
    throw new AppError(
      `restore failed (${err.message}). The database was rolled back to how it was before. The safety copy is backups/${safetyCopy}`,
      500,
    );
  } finally {
    restoring = false;
  }
};
