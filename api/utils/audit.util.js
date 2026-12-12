const AuditLog = require("../models/audit.model");
const logger = require("./logger.util");

exports.record = async (admin, entry, session) => {
  const row = {
    admin: String(admin._id || admin.id),
    adminName: admin.name || "",
    action: entry.action,
    entity: entry.entity,
    entityId: entry.entityId ? String(entry.entityId) : "",
    entityName: entry.entityName || "",
    from:
      entry.from === undefined || entry.from === null ? "" : String(entry.from),
    to: entry.to === undefined || entry.to === null ? "" : String(entry.to),
    note: entry.note || "",
  };
  if (session) {
    await AuditLog.create([row], { session });
    return;
  }
  try {
    await AuditLog.create(row);
  } catch (err) {
    logger.error(`audit log failed: ${err.message}`);
  }
};
