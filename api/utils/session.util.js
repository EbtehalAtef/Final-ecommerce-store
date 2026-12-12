const crypto = require("crypto");
const mongoose = require("mongoose");
const User = require("../models/user.model");
const Session = require("../models/session.model");
const { sameSiteValue, cookieSecure } = require("../config/cookie");

const COOKIE_NAME = "refresh_token";
const SESSION_DAYS = 30;
const MAX_SESSIONS = 10;
const GRACE_MS = 10 * 1000;

const hash = (text) => crypto.createHash("sha256").update(text).digest("hex");
const newSecret = () => crypto.randomBytes(32).toString("hex");
const same = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const readCookie = (req) => {
  const raw = req.headers.cookie;
  if (!raw) {
    return "";
  }
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === COOKIE_NAME) {
      return part.slice(i + 1).trim();
    }
  }
  return "";
};

const cookieOptions = () => {
  return {
    httpOnly: true,
    sameSite: sameSiteValue(),
    secure: cookieSecure(),
    path: "/api/v1/auth",
  };
};
const setCookie = (res, value, expiresAt) =>
  res.cookie(COOKIE_NAME, value, { ...cookieOptions(), expires: expiresAt });
const clearCookie = (res) => res.clearCookie(COOKIE_NAME, cookieOptions());

const create = async (user, req) => {
  const secret = newSecret();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  const session = await mongoose.connection.transaction(async (dbSession) => {
    const made = await Session.create(
      [
        {
          user: String(user._id),
          tokenHash: hash(secret),
          device: String(req.headers["user-agent"] || "").slice(0, 120),
          expiresAt,
        },
      ],
      { session: dbSession },
    );
    await User.updateOne(
      { _id: String(user._id) },
      { $inc: { sessionChanges: 1 } },
      { session: dbSession },
    );
    const old = await Session.find({ user: String(user._id) })
      .sort("-createdAt")
      .skip(MAX_SESSIONS)
      .select("_id")
      .session(dbSession);
    if (old.length) {
      await Session.deleteMany(
        { _id: { $in: old.map((s) => s._id) } },
        { session: dbSession },
      );
    }
    return made[0];
  });
  return { session, refreshToken: `${session._id}.${secret}`, expiresAt };
};

const parse = (token) => {
  const m = /^([a-f0-9]{24})\.([a-f0-9]{64})$/.exec(token || "");
  return m ? { id: m[1], secret: m[2] } : null;
};

const rotate = async (token) => {
  const p = parse(token);
  if (!p) {
    return null;
  }
  const oldHash = hash(p.secret);
  const next = newSecret();
  const session = await Session.findOneAndUpdate(
    { _id: p.id, tokenHash: oldHash, expiresAt: { $gt: new Date() } },
    {
      $set: {
        tokenHash: hash(next),
        previousHash: oldHash,
        rotatedAt: new Date(),
        lastUsedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
  if (session) {
    return { session, refreshToken: `${session._id}.${next}` };
  }
  const found = await Session.findById(p.id);
  if (!found || found.expiresAt <= new Date()) {
    return null;
  }
  if (same(found.previousHash, oldHash)) {
    if (found.rotatedAt && Date.now() - found.rotatedAt.getTime() <= GRACE_MS) {
      return { session: found, refreshToken: null };
    }
    await Session.deleteOne({ _id: found._id });
  }
  return null;
};

const isOpen = async (sid, userId) => {
  if (typeof sid !== "string" || !/^[a-f0-9]{24}$/.test(sid)) {
    return false;
  }
  return !!(await Session.exists({
    _id: sid,
    user: String(userId),
    expiresAt: { $gt: new Date() },
  }));
};

module.exports = {
  COOKIE_NAME,
  GRACE_MS,
  hash,
  readCookie,
  setCookie,
  clearCookie,
  create,
  parse,
  rotate,
  isOpen,
};
