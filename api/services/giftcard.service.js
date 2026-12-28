const crypto = require("crypto");
const GiftCard = require("../models/giftcard.model");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");
const { getPaging } = require("../config/paging");

const round2 = (n) => Math.round(n * 100) / 100;

const makeCode = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const pick = () =>
    Array.from(
      { length: 4 },
      () => alphabet[crypto.randomInt(alphabet.length)],
    ).join("");
  return "GC-" + pick() + "-" + pick();
};

const readCode = (value) => {
  const code = String(value || "")
    .trim()
    .toUpperCase();
  if (!/^GC-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) {
    throw new AppError("the gift card code looks like GC-XXXX-XXXX", 400);
  }
  return code;
};

const findUsable = async (code, session) => {
  const card = await GiftCard.findOne({ code }).session(session || null);
  if (!card || !card.isActive) {
    throw new AppError("this gift card is not available", 400);
  }
  if (card.expiresAt && card.expiresAt.getTime() < Date.now()) {
    throw new AppError("this gift card has expired", 400);
  }
  if (card.balance <= 0) {
    throw new AppError("this gift card has no money left on it", 400);
  }
  return card;
};

const check = async (code) => {
  const card = await findUsable(readCode(code));
  return { code: card.code, balance: card.balance };
};

const create = async ({ admin, body }) => {
  const amount = round2(Number(body && body.amount));
  if (!Number.isFinite(amount) || amount < 1 || amount > 100000) {
    throw new AppError("the amount has to be a number from 1 to 100000", 400);
  }
  let expiresAt = null;
  if (body && body.expiresAt) {
    const when = new Date(body.expiresAt);
    if (isNaN(when.getTime())) {
      throw new AppError("the last day is not a valid date", 400);
    }
    expiresAt = when;
  }
  const note = String((body && body.note) || "").slice(0, 200);
  let code = makeCode();
  for (let i = 0; i < 5; i++) {
    if (!(await GiftCard.exists({ code }))) {
      break;
    }
    code = makeCode();
  }
  const card = await GiftCard.create({
    code,
    amount,
    balance: amount,
    expiresAt,
    note,
    createdBy: String((admin && (admin.name || admin.id)) || ""),
  });
  await record(admin, {
    action: "GIFT_CARD_CREATED",
    entity: "GiftCard",
    entityId: card._id,
    entityName: card.code,
    to: amount + " EGP",
  });
  return card;
};

const list = async (query) => {
  const paging = getPaging(query, 20, 100);
  const total = await GiftCard.countDocuments({});
  const rows = await GiftCard.find({})
    .sort("-createdAt")
    .skip(paging.skip)
    .limit(paging.limit);
  return {
    data: rows,
    page: paging.page,
    pages: Math.max(1, Math.ceil(total / paging.limit)),
    total,
  };
};

const setActive = async ({ admin, id, body }) => {
  const card = await GiftCard.findById(id);
  if (!card) {
    throw new AppError("gift card not found", 404);
  }
  card.isActive = body && body.isActive === false ? false : true;
  await card.save();
  await record(admin, {
    action: "GIFT_CARD_CHANGED",
    entity: "GiftCard",
    entityId: card._id,
    entityName: card.code,
    to: card.isActive ? "active" : "stopped",
  });
  return card;
};

const applyToOrder = async ({ code, orderTotal, orderId, userId, session }) => {
  if (!code) {
    return { card: null, amount: 0 };
  }
  const card = await findUsable(readCode(code), session);
  const amount = round2(Math.min(card.balance, orderTotal));
  if (amount <= 0) {
    return { card: null, amount: 0 };
  }
  const updated = await GiftCard.findOneAndUpdate(
    { _id: card._id, balance: { $gte: amount } },
    {
      $inc: { balance: -amount },
      $push: {
        uses: {
          order: String(orderId || ""),
          user: String(userId || ""),
          amount,
        },
      },
    },
    { session, new: true },
  );
  if (!updated) {
    throw new AppError(
      "this gift card was used at the same moment, try again",
      409,
    );
  }
  return { card: updated, amount };
};

// When an order is cancelled or refunded, the part that the card paid goes
// back on the card. Running it twice does nothing, because the use is marked.
const refundToOrder = async ({ orderId, session }) => {
  const id = String(orderId || "");
  if (!id) {
    return 0;
  }
  const cards = await GiftCard.find({ "uses.order": id }).session(
    session || null,
  );
  let given = 0;
  for (const card of cards) {
    const uses = (card.uses || []).filter(
      (use) => String(use.order) === id && !use.refunded,
    );
    for (const use of uses) {
      const back = round2(Number(use.amount) || 0);
      if (back <= 0) {
        continue;
      }
      await GiftCard.updateOne(
        { _id: card._id, "uses.order": id, "uses.at": use.at },
        {
          $inc: { balance: back },
          $set: { "uses.$.refunded": true },
        },
        { session },
      );
      given = round2(given + back);
    }
  }
  return given;
};

module.exports = {
  create,
  list,
  setActive,
  check,
  applyToOrder,
  refundToOrder,
  readCode,
  round2,
};
