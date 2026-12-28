// Shared setup for the API tests: a throwaway database, a real listening
// server, and a few records the flows need. Nothing here touches the
// developer's own database.
const path = require("path");
const fs = require("fs");

process.env.NODE_ENV = "test";
process.env.ENV_STAGE = "test";
process.env.DB_NAME = "store_test";
process.env.SECRET_KEY =
  "test-secret-key-0123456789abcdef0123456789abcdef0123456789abcdef";
process.env.JWT_EXPIRES_IN = "1h";
process.env.ALLOWED_ORIGINS = "http://localhost:4200";
process.env.COOKIE_SECURE = "false";
process.env.PORT = "0";

const os = require("os");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

const systemBinary = [
  process.env.MONGOMS_SYSTEM_BINARY,
  "/workspace/tools-bin/mongod",
  "/usr/bin/mongod",
].find((p) => p && fs.existsSync(p));

let memoryServer = null;
let server = null;
let base = "";

let starting = null;

const start = async () => {
  if (server) {
    return base;
  }
  if (starting) {
    return starting;
  }
  starting = boot();
  try {
    return await starting;
  } finally {
    starting = null;
  }
};

const boot = async () => {
  const dbPath = fs.mkdtempSync(path.join(os.tmpdir(), "store-test-"));
  memoryServer = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger", dbPath },
    ...(systemBinary ? { binary: { systemBinary } } : {}),
  });
  process.env.DATABASE_URI = memoryServer.getUri("store_test");

  const mongoose = require("mongoose");
  await mongoose.connect(process.env.DATABASE_URI, {
    serverSelectionTimeoutMS: 20000,
  });
  await mongoose.connection.dropDatabase();

  const app = require("../app");
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
  return base;
};

const stop = async () => {
  const mongoose = require("mongoose");
  if (server) {
    await new Promise((resolve) => server.close(resolve));
    server = null;
  }
  await mongoose.connection.close();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

const api = async (method, path, body, token, headers = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let payload = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { raw: text };
  }
  return { status: res.status, body: payload };
};

const seed = async () => {
  const User = require("../models/user.model");
  const Coupon = require("../models/coupon.model");
  await User.deleteMany({});
  await Coupon.deleteMany({});
  const Category = require("../models/category.model");
  const Product = require("../models/product.model");
  const Setting = require("../models/setting.model");

  const admin = await User.create({
    name: "Test Admin",
    email: "admin@test.local",
    password: "Test1234!",
    role: "admin",
    emailVerifiedAt: new Date(),
  });
  const customer = await User.create({
    name: "Test Customer",
    email: "customer@test.local",
    password: "Test1234!",
    role: "user",
    emailVerifiedAt: new Date(),
  });
  const category = await Category.create({ name: "Dresses", slug: "dresses" });
  const product = await Product.create({
    name: "Summer Dress",
    slug: "summer-dress",
    desc: "A light dress",
    price: 500,
    stock: 10,
    category: category._id,
    isAvailable: true,
    imgURL: "dress.jpg",
  });
  const variantProduct = await Product.create({
    name: "Two Tone Dress",
    slug: "two-tone-dress",
    desc: "A dress with sizes",
    price: 700,
    stock: 0,
    category: category._id,
    isAvailable: true,
    imgURL: "two-tone.jpg",
    variants: [
      { size: "M", color: "Blue", stock: 4 },
      { size: "L", color: "Blue", stock: 0 },
    ],
  });
  await Coupon.create({
    code: "TEST10",
    type: "percent",
    value: 10,
    isActive: true,
  });
  await Setting.create({ key: "taxRate", value: 14 });
  return { admin, customer, category, product, variantProduct };
};

module.exports = { start, stop, api, seed };
