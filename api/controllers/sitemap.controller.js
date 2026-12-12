const Product = require("../models/product.model");
const Category = require("../models/category.model");
const Page = require("../models/page.model");
const asyncError = require("../utils/catchAsync.util");

const HOUR = 60 * 60 * 1000;
const PER_FILE = 20000;
const cache = new Map();

const baseUrl = () =>
  (
    process.env.FRONTEND_URL ||
    (process.env.ALLOWED_ORIGINS || "").split(",")[0] ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");

const escapeXml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
const one = (loc, lastmod, priority) =>
  `  <url>\n    <loc>${escapeXml(loc)}</loc>\n${lastmod ? `    <lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>\n` : ""}    <priority>${priority}</priority>\n  </url>`;
const wrap = (rows) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;

const cachedXml = async (name, make) => {
  const held = cache.get(name);
  if (held && Date.now() - held.at <= HOUR) {
    return held.xml;
  }
  const xml = await make();
  cache.set(name, { at: Date.now(), xml });
  return xml;
};

const buildStatic = async () => {
  const base = baseUrl();
  const pages = await Page.find({}).select("slug updatedAt");
  const rows = [one(base + "/", "", "1.0")];
  for (const p of pages) {
    rows.push(
      one(`${base}/page/${encodeURIComponent(p.slug)}`, p.updatedAt, "0.4"),
    );
  }
  return wrap(rows);
};

const buildCategories = async () => {
  const base = baseUrl();
  const categories = await Category.find({
    isDeleted: false,
    isVisible: true,
  }).select("slug updatedAt");
  const rows = categories.map((c) =>
    one(
      `${base}/products?category=${encodeURIComponent(c.slug)}`,
      c.updatedAt,
      "0.8",
    ),
  );
  return wrap(rows.length ? rows : [one(base + "/products", "", "0.8")]);
};

const productFiles = async () =>
  Math.max(
    1,
    Math.ceil(
      (await Product.countDocuments({ isDeleted: false, isAvailable: true })) /
        PER_FILE,
    ),
  );

const buildProducts = async (page) => {
  const base = baseUrl();
  const products = await Product.find({ isDeleted: false, isAvailable: true })
    .select("slug updatedAt")
    .sort("-updatedAt _id")
    .skip((page - 1) * PER_FILE)
    .limit(PER_FILE);
  const rows = products.map((p) =>
    one(`${base}/product/${encodeURIComponent(p.slug)}`, p.updatedAt, "0.9"),
  );
  return wrap(rows);
};

exports.getIndex = asyncError(async (req, res) => {
  const xml = await cachedXml("index", async () => {
    const base = baseUrl();
    const files = ["pages.xml", "categories.xml"];
    const count = await productFiles();
    for (let i = 1; i <= count; i++) {
      files.push("products-" + i + ".xml");
    }
    const rows = files.map(
      (name) =>
        `  <sitemap>\n    <loc>${escapeXml(base + "/sitemap.xml/" + name)}</loc>\n    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n  </sitemap>`,
    );
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</sitemapindex>\n`;
  });
  res.type("application/xml").status(200).send(xml);
});

exports.getPages = asyncError(async (req, res) => {
  res
    .type("application/xml")
    .status(200)
    .send(await cachedXml("pages.xml", buildStatic));
});

exports.getCategories = asyncError(async (req, res) => {
  res
    .type("application/xml")
    .status(200)
    .send(await cachedXml("categories.xml", buildCategories));
});

exports.getProducts = asyncError(async (req, res) => {
  const page = Number(req.params.page);
  if (!Number.isInteger(page) || page < 1) {
    return res
      .type("application/xml")
      .status(404)
      .send(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n',
      );
  }
  if (page > (await productFiles())) {
    return res
      .type("application/xml")
      .status(404)
      .send(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n',
      );
  }
  res
    .type("application/xml")
    .status(200)
    .send(
      await cachedXml("products-" + page + ".xml", () => buildProducts(page)),
    );
});

exports.clearSitemapCache = () => {
  cache.clear();
};
