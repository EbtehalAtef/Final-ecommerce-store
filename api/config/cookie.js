const sameSiteValue = () =>
  ["strict", "lax", "none"].includes(
    (process.env.COOKIE_SAMESITE || "").toLowerCase(),
  )
    ? process.env.COOKIE_SAMESITE.toLowerCase()
    : "lax";

const cookieSecure = () =>
  process.env.COOKIE_SECURE === "true" || sameSiteValue() === "none";

const cookieProblem = () => {
  if (cookieSecure()) {
    return null;
  }
  return "COOKIE_SECURE is not true, so the login cookie can travel over plain http. Write COOKIE_SECURE=true and serve the site over https";
};

module.exports = { sameSiteValue, cookieSecure, cookieProblem };
