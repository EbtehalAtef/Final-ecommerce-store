const Page = require("../models/page.model");
const AppError = require("../utils/appError.util");
const { record } = require("../utils/audit.util");
const asyncError = require("../utils/catchAsync.util");

const defaultTitles = {
  terms: "Terms & Conditions",
  privacy: "Privacy Policy",
  copyrights: "Copyrights",
};

exports.getPage = asyncError(async (req, res) => {
  const myPage = await Page.findOne({ slug: req.params.slug });
  if (!myPage) {
    if (!defaultTitles[req.params.slug]) {
      throw new AppError("page not found", 404);
    }
    return res
      .status(200)
      .json({
        message: "page",
        data: {
          slug: req.params.slug,
          title: defaultTitles[req.params.slug],
          content: "",
        },
      });
  }
  res.status(200).json({ message: "page", data: myPage });
});

exports.getAllPages = asyncError(async (req, res) => {
  const saved = await Page.find();
  const myPages = [];
  for (const slug of Object.keys(defaultTitles)) {
    const found = saved.find((p) => p.slug === slug);
    myPages.push(found || { slug, title: defaultTitles[slug], content: "" });
  }
  res.status(200).json({ message: "list all pages", data: myPages });
});

exports.updatePage = asyncError(async (req, res) => {
  const { title, content } = req.body;
  let myPage = await Page.findOne({ slug: req.params.slug });
  if (!myPage) {
    if (!defaultTitles[req.params.slug]) {
      throw new AppError("page not found", 404);
    }
    myPage = new Page({
      slug: req.params.slug,
      title: defaultTitles[req.params.slug],
    });
  }
  if (title !== undefined) {
    myPage.title = title;
  }
  if (content !== undefined) {
    myPage.content = content;
  }
  await myPage.save();
  await record(req.user, {
    action: "CONTENT_CHANGED",
    entity: "Page",
    entityId: myPage._id,
    entityName: String(myPage.slug || ""),
    note: "updated",
  });
  res.status(200).json({ message: "page updated", data: myPage });
});
