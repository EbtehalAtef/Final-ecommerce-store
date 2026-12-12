const mongoose = require("mongoose");
const Address = require("../models/address.model");
const AppError = require("../utils/appError.util");
const asyncError = require("../utils/catchAsync.util");

exports.getMyAddresses = asyncError(async (req, res) => {
  const myAddresses = await Address.find({ user: String(req.user._id) }).sort(
    "-isDefault",
  );
  res.status(200).json({ message: "my addresses", data: myAddresses });
});

const v = require("../utils/validate.util");

const checkFields = (body, mustHaveAll) => {
  for (const name of [
    "label",
    "country",
    "governorate",
    "area",
    "street",
    "floor",
    "phone",
  ]) {
    const v = body[name];
    if (v !== undefined && typeof v !== "string") {
      throw new AppError("address fields must be text (string)", 400);
    }
    if (
      name !== "floor" &&
      name !== "phone" &&
      (mustHaveAll || v !== undefined) &&
      (typeof v !== "string" || !v.trim())
    ) {
      throw new AppError(name + " is required", 400);
    }
  }
  if (
    body.phone !== undefined &&
    typeof body.phone === "string" &&
    body.phone.trim() !== ""
  ) {
    const problem = v.phoneProblem(body.phone);
    if (problem) {
      throw new AppError(problem, 400);
    }
  }
};
const pick = (body) => {
  const data = {};
  for (const name of [
    "label",
    "country",
    "governorate",
    "area",
    "street",
    "floor",
    "phone",
  ]) {
    if (body[name] !== undefined) {
      data[name] = body[name];
    }
  }
  return data;
};

exports.addAddress = asyncError(async (req, res) => {
  const { isDefault } = req.body;
  checkFields(req.body, true);
  const userId = String(req.user._id);
  let myAddress;
  await mongoose.connection.transaction(async (session) => {
    const count = await Address.countDocuments({ user: userId }).session(
      session,
    );
    const makeDefault = count === 0 || isDefault === true;
    if (makeDefault) {
      await Address.updateMany(
        { user: userId },
        { isDefault: false },
        { session },
      );
    }
    const created = await Address.create(
      [{ user: userId, ...pick(req.body), isDefault: makeDefault }],
      { session },
    );
    myAddress = created[0];
  });
  res.status(201).json({ message: "address added", data: myAddress });
});

exports.updateAddress = asyncError(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError("address not found", 404);
  }
  const { isDefault } = req.body;
  checkFields(req.body, false);
  const userId = String(req.user._id);
  let myAddress;
  await mongoose.connection.transaction(async (session) => {
    myAddress = await Address.findOne({
      _id: req.params.id,
      user: userId,
    }).session(session);
    if (!myAddress) {
      throw new AppError("address not found", 404);
    }
    myAddress.set(pick(req.body));
    if (isDefault === true) {
      await Address.updateMany(
        { user: userId },
        { isDefault: false },
        { session },
      );
      myAddress.isDefault = true;
    }
    await myAddress.save({ session });
  });
  res.status(200).json({ message: "address updated", data: myAddress });
});

exports.deleteAddress = asyncError(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    throw new AppError("address not found", 404);
  }
  const userId = String(req.user._id);
  let myAddress;
  await mongoose.connection.transaction(async (session) => {
    myAddress = await Address.findOneAndDelete(
      { _id: req.params.id, user: userId },
      { session },
    );
    if (!myAddress) {
      throw new AppError("address not found", 404);
    }
    if (myAddress.isDefault) {
      const another = await Address.findOne({ user: userId }).session(session);
      if (another) {
        another.isDefault = true;
        await another.save({ session });
      }
    }
  });
  res.status(200).json({ message: "address deleted", data: myAddress });
});
