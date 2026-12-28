const crypto = require("crypto");
const User = require("../models/user.model");
const Campaign = require("../models/campaign.model");
const AppError = require("../utils/appError.util");
const mail = require("../utils/mail.util");
const logger = require("../utils/logger.util");
const webUrl = () =>
  (
    String(process.env.WEB_URL || "").trim() ||
    String(process.env.ALLOWED_ORIGINS || "").split(",")[0] ||
    "http://localhost:4200"
  ).replace(/\/+$/, "");

// A subscriber needs a way out of every mail, so each customer gets a long
// random token the first time we write to them.
const tokenFor = async (myUser) => {
  if (myUser.newsletterToken) {
    return myUser.newsletterToken;
  }
  const token = crypto.randomBytes(24).toString("hex");
  await User.updateOne({ _id: myUser._id }, { newsletterToken: token });
  return token;
};

const unsubscribeLink = (token) => `${webUrl()}/offers-off/${token}`;

// The customer's own switch is the control here: an account that never
// confirmed its email still asked for (or never turned off) the offers.
const audienceQuery = () => ({
  role: "user",
  newsletter: { $ne: false },
  email: { $type: "string", $ne: "" },
});

const countAudience = () => User.countDocuments(audienceQuery());

const readSubject = (value) => {
  const subject = String(value || "")
    .trim()
    .replace(/\s+/g, " ");
  if (!subject) {
    throw new AppError("write the subject first", 400);
  }
  if (subject.length > 120) {
    throw new AppError("the subject is too long, 120 letters at most", 400);
  }
  return subject;
};

const readBody = (value) => {
  const body = String(value || "").trim();
  if (!body) {
    throw new AppError("write the message first", 400);
  }
  if (body.length > 4000) {
    throw new AppError("the message is too long, 4000 letters at most", 400);
  }
  return body;
};

exports.list = async ({ query }) => {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = 20;
  const total = await Campaign.countDocuments();
  const rows = await Campaign.find()
    .sort("-createdAt")
    .skip((page - 1) * limit)
    .limit(limit);
  return {
    data: rows,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    total,
    audience: await countAudience(),
  };
};

exports.saveDraft = async ({ body, admin }) => {
  const campaign = await Campaign.create({
    subject: readSubject(body.subject),
    body: readBody(body.body),
    createdBy: admin ? String(admin._id) : "",
  });
  return campaign;
};

exports.updateDraft = async ({ id, body }) => {
  const campaign = await Campaign.findById(id);
  if (!campaign) {
    throw new AppError("no campaign with this id", 404);
  }
  if (campaign.status !== "draft") {
    throw new AppError("this campaign was already sent", 400);
  }
  if (body.subject !== undefined) {
    campaign.subject = readSubject(body.subject);
  }
  if (body.body !== undefined) {
    campaign.body = readBody(body.body);
  }
  await campaign.save();
  return campaign;
};

exports.remove = async ({ id }) => {
  const campaign = await Campaign.findById(id);
  if (!campaign) {
    throw new AppError("no campaign with this id", 404);
  }
  if (campaign.status === "sending") {
    throw new AppError("this campaign is being sent right now", 400);
  }
  await Campaign.deleteOne({ _id: campaign._id });
  return { id: campaign._id };
};

// Sending happens after the answer goes back, so the admin page does not hang
// while the mails go out one by one.
const sendNow = async (campaignId) => {
  const campaign = await Campaign.findById(campaignId);
  if (!campaign || campaign.status !== "sending") {
    return;
  }
  const people = await User.find(audienceQuery()).select(
    "+newsletterToken name email",
  );
  campaign.audience = people.length;
  let sent = 0;
  let failed = 0;
  for (const person of people) {
    try {
      const token = await tokenFor(person);
      await mail.sendMail({
        to: person.email,
        subject: campaign.subject,
        text:
          `Hello ${person.name || "there"},\n\n` +
          campaign.body +
          `\n\nYou are getting this because you asked for our offers.\n` +
          `To stop them: ${unsubscribeLink(token)}\n`,
      });
      sent += 1;
    } catch (err) {
      failed += 1;
      logger.error(`campaign mail to ${person.email} failed: ${err.message}`);
    }
    if ((sent + failed) % 20 === 0) {
      await Campaign.updateOne(
        { _id: campaign._id },
        { sentCount: sent, failedCount: failed, audience: people.length },
      );
    }
  }
  campaign.sentCount = sent;
  campaign.failedCount = failed;
  campaign.status = "sent";
  campaign.sentAt = new Date();
  await campaign.save();
};

exports.send = async ({ id }) => {
  const campaign = await Campaign.findById(id);
  if (!campaign) {
    throw new AppError("no campaign with this id", 404);
  }
  if (campaign.status !== "draft") {
    throw new AppError("this campaign was already sent", 400);
  }
  const people = await countAudience();
  if (people === 0) {
    throw new AppError(
      "nobody is subscribed yet, there is no one to send to",
      400,
    );
  }
  campaign.status = "sending";
  campaign.audience = people;
  await campaign.save();
  setImmediate(() => {
    sendNow(campaign._id).catch((err) =>
      logger.error("campaign sending failed: " + err.message),
    );
  });
  return campaign;
};

exports.unsubscribe = async ({ token }) => {
  const clean = String(token || "").trim();
  if (clean.length < 16) {
    throw new AppError("this link is not valid", 400);
  }
  const person = await User.findOne({ newsletterToken: clean }).select(
    "_id name newsletter",
  );
  if (!person) {
    throw new AppError("this link is not valid", 400);
  }
  person.newsletter = false;
  await User.updateOne({ _id: person._id }, { newsletter: false });
  return { name: person.name || "" };
};

exports.setMine = async ({ userId, value }) => {
  const wanted = value === true || value === "true" || value === 1;
  const myUser = await User.findByIdAndUpdate(
    userId,
    { newsletter: wanted },
    { returnDocument: "after" },
  );
  if (!myUser) {
    throw new AppError("user not found", 404);
  }
  if (wanted && !myUser.newsletterToken) {
    await tokenFor(myUser);
  }
  return { newsletter: !!myUser.newsletter };
};
