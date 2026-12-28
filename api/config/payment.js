const clean = (value) => String(value || "").trim();

const paymob = () => {
  const apiKey = clean(process.env.PAYMOB_API_KEY);
  const integrationId = clean(process.env.PAYMOB_INTEGRATION_ID);
  const iframeId = clean(process.env.PAYMOB_IFRAME_ID);
  const hmacSecret = clean(process.env.PAYMOB_HMAC_SECRET);
  const baseUrl =
    clean(process.env.PAYMOB_BASE_URL) || "https://accept.paymob.com";
  const enabled = !!(apiKey && integrationId && iframeId && hmacSecret);
  return {
    enabled,
    mode: enabled ? clean(process.env.PAYMOB_MODE) || "test" : "",
    apiKey,
    integrationId,
    iframeId,
    hmacSecret,
    baseUrl: baseUrl.replace(/\/+$/, ""),
    callbackUrl: clean(process.env.PAYMOB_CALLBACK_URL),
    webUrl: (
      clean(process.env.WEB_URL) ||
      clean(process.env.ALLOWED_ORIGINS).split(",")[0] ||
      "http://localhost:4200"
    ).replace(/\/+$/, ""),
  };
};

const cardEnabled = () => paymob().enabled;

module.exports = { paymob, cardEnabled };
