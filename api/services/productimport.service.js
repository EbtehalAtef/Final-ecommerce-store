const fs = require("fs");
const path = require("path");
const Product = require("../models/product.model");
const Category = require("../models/category.model");
const Movement = require("../models/inventory.model");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");

const UPLOADS = path.join(__dirname, "..", "uploads");
const MAX_ROWS = 500;

// A small reader for the plain CSV the admin page produces: a comma between
// fields, quotes around a field that holds a comma, and one row per line.
const readRows = (text) => {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((one) => one.some((cell) => String(cell).trim() !== ""));
};

const slugOf = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "product";

const freeSlug = async (base) => {
  let slug = base;
  let n = 2;
  while (await Product.exists({ slug })) {
    slug = base + "-" + n;
    n += 1;
  }
  return slug;
};

const cleanText = (value, max) =>
  String(value || "")
    .trim()
    .slice(0, max);

const readNumber = (value) => {
  const raw = String(value || "")
    .trim()
    .replace(/,/g, "");
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

const importCsv = async ({ admin, buffer }) => {
  if (!buffer || buffer.length === 0) {
    throw new AppError("choose a CSV file first", 400);
  }
  const text = buffer.toString("utf8");
  const rows = readRows(text);
  if (rows.length < 2) {
    throw new AppError(
      "the file needs a first line with the column names and then the products",
      400,
    );
  }
  const head = rows[0].map((cell) => String(cell).trim().toLowerCase());
  const at = (name) => head.indexOf(name);
  for (const needed of ["name", "price", "stock", "category", "img"]) {
    if (at(needed) === -1) {
      throw new AppError("the file has no " + needed + " column", 400);
    }
  }
  if (rows.length - 1 > MAX_ROWS) {
    throw new AppError(`one file can hold ${MAX_ROWS} products at most`, 400);
  }

  const categories = await Category.find({ isDeleted: false }, { name: true });
  const byName = new Map(
    categories.map((one) => [String(one.name).trim().toLowerCase(), one._id]),
  );

  let created = 0;
  const errors = [];
  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i];
    const line = i + 1;
    try {
      const name = cleanText(row[at("name")], 120);
      if (name.length < 2) {
        throw new Error("the name is too short");
      }
      const price = readNumber(row[at("price")]);
      if (price === null || price < 0) {
        throw new Error("the price is not a number");
      }
      const stockRaw = readNumber(row[at("stock")]);
      if (stockRaw === null || stockRaw < 0 || !Number.isInteger(stockRaw)) {
        throw new Error("the stock is not a whole number");
      }
      const categoryName = cleanText(row[at("category")], 100).toLowerCase();
      const category = byName.get(categoryName);
      if (!category) {
        throw new Error("no category called " + (categoryName || "(empty)"));
      }
      const img = cleanText(row[at("img")], 120);
      if (!img || !fs.existsSync(path.join(UPLOADS, img))) {
        throw new Error(
          "the picture " + (img || "(empty)") + " is not uploaded",
        );
      }
      const slugColumn =
        at("slug") === -1 ? "" : cleanText(row[at("slug")], 80);
      const slug = await freeSlug(slugOf(slugColumn || name));
      const desc = at("desc") === -1 ? "" : cleanText(row[at("desc")], 2000);
      const brand = at("brand") === -1 ? "" : cleanText(row[at("brand")], 60);
      const weightGrams =
        at("weight") === -1 ? 0 : readNumber(row[at("weight")]);
      if (weightGrams !== null && (weightGrams < 0 || weightGrams > 100000)) {
        throw new Error("the weight must be from 0 to 100000 grams");
      }
      const availableColumn =
        at("available") === -1
          ? ""
          : String(row[at("available")] || "")
              .trim()
              .toLowerCase();
      const isAvailable = !["0", "no", "false", "لا"].includes(availableColumn);

      const made = await Product.create({
        name,
        slug,
        desc,
        price,
        stock: stockRaw,
        category,
        imgURL: img,
        isAvailable,
        weight: weightGrams === null ? 0 : weightGrams,
        ...(brand ? { brand } : {}),
      });
      if (made.stock > 0) {
        await Movement.create({
          product: String(made._id),
          productName: made.name,
          type: "PURCHASE",
          quantity: made.stock,
          stockAfter: made.stock,
          referenceType: "ADMIN",
          referenceId: String(admin.id),
          reason: "stock from the imported file",
          by: String(admin.id),
        });
      }
      created += 1;
    } catch (err) {
      errors.push({ line, reason: err.message });
    }
  }

  await record(admin, {
    action: "PRODUCTS_IMPORTED",
    entity: "Product",
    entityName: "import",
    to: created + " added, " + errors.length + " skipped",
  });

  return { created, skipped: errors.length, errors: errors.slice(0, 50) };
};

module.exports = { importCsv, readRows, slugOf };
