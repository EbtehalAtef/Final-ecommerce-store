const Category = require("../models/category.model");

const descendantIds = async (id, onlyVisible) => {
  const ids = [];
  let level = [String(id)];
  while (level.length > 0) {
    const children = await Category.find({
      parent: { $in: level },
      isDeleted: false,
      ...(onlyVisible ? { isVisible: true } : {}),
    });
    level = children
      .map((c) => String(c._id))
      .filter((c) => !ids.includes(c) && c !== String(id));
    ids.push(...level);
  }
  return ids;
};

const hiddenCategoryIds = async (session) => {
  const all = await Category.find({ isDeleted: false })
    .select("_id parent isVisible")
    .session(session || null);
  const hidden = new Set(
    all.filter((c) => c.isVisible === false).map((c) => String(c._id)),
  );
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of all) {
      if (
        c.parent &&
        hidden.has(String(c.parent)) &&
        !hidden.has(String(c._id))
      ) {
        hidden.add(String(c._id));
        grew = true;
      }
    }
  }
  return [...hidden];
};

module.exports = { descendantIds, hiddenCategoryIds };
