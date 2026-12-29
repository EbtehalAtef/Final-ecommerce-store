const fs = require("fs");
const path = require("path");
const { createBackup } = require("./database.service");
const backupConfig = require("../config/backupSchedule");
const logger = require("../utils/logger.util");

const backupsRoot = path.join(__dirname, "..", "backups");
const EVERY_MS = 10 * 60 * 1000;
const PREFIX = "auto-backup";

const autoBackups = () => {
  if (!fs.existsSync(backupsRoot)) {
    return [];
  }
  return fs
    .readdirSync(backupsRoot)
    .filter((name) => name.startsWith(PREFIX + "-"))
    .sort();
};

// Keep the newest ones and delete the rest, oldest first.
const prune = (keep) => {
  const all = autoBackups();
  const drop = all.slice(0, Math.max(all.length - keep, 0));
  for (const name of drop) {
    fs.rmSync(path.join(backupsRoot, name), { recursive: true, force: true });
    logger.info(`old automatic backup removed: ${name}`);
  }
  return { kept: all.length - drop.length, removed: drop.length };
};

const due = (schedule, now = new Date()) => {
  if (!schedule.isActive) {
    return false;
  }
  if (now.getHours() < Number(schedule.hour)) {
    return false;
  }
  return backupConfig.dayOf(schedule.lastRunAt) !== backupConfig.dayOf(now);
};

const runBackup = async ({ force = false } = {}) => {
  const schedule = await backupConfig.getSchedule();
  if (!force && !due(schedule)) {
    return { ran: false, reason: "not due" };
  }
  let file = "";
  try {
    file = await createBackup(PREFIX);
    const pruned = prune(Number(schedule.keep) || backupConfig.DEFAULTS.keep);
    await backupConfig.saveRun(schedule, {
      file,
      result: `ok (${pruned.kept} kept, ${pruned.removed} removed)`,
    });
    logger.info(`automatic backup finished: ${file}`);
    return { ran: true, file, ...pruned };
  } catch (err) {
    await backupConfig.saveRun(schedule, {
      file,
      result: "failed: " + String(err.message || "").slice(0, 150),
    });
    logger.error(`automatic backup failed: ${err.message}`);
    throw err;
  }
};

const checkOnce = async () => {
  const schedule = await backupConfig.getSchedule();
  if (!due(schedule)) {
    return { ran: false, reason: "not due" };
  }
  return runBackup({ force: true });
};

const start = () => {
  const first = setTimeout(
    () => {
      checkOnce().catch((err) =>
        logger.error(`automatic backup check failed: ${err.message}`),
      );
    },
    3 * 60 * 1000,
  );
  if (first.unref) {
    first.unref();
  }
  const repeat = setInterval(() => {
    checkOnce().catch((err) =>
      logger.error(`automatic backup check failed: ${err.message}`),
    );
  }, EVERY_MS);
  if (repeat.unref) {
    repeat.unref();
  }
};

module.exports = {
  start,
  checkOnce,
  runBackup,
  due,
  prune,
  autoBackups,
  PREFIX,
};
