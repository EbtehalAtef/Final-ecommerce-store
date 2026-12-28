const https = require("https");
const crypto = require("crypto");
const { URL } = require("url");
const { paymob } = require("../config/payment");
const AppError = require("../utils/appError.util");
const logger = require("../utils/logger.util");

const postJson = (url, body, headers) =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const payload = JSON.stringify(body);
    const request = https.request(
      {
        hostname: target.hostname,
        port: target.port || 443,
        path: target.pathname + target.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
          ...headers,
        },
        timeout: 20000,
      },
      (response) => {
        let text = "";
        response.on("data", (chunk) => (text += chunk));
        response.on("end", () => {
          let data = null;
          try {
            data = text ? JSON.parse(text) : null;
          } catch (err) {
            data = null;
          }
          if (response.statusCode >= 200 && response.statusCode < 300) {
            resolve(data);
            return;
          }
          const message =
            (data && (data.message || data.detail || data.error)) ||
            "paymob refused the request (" + response.statusCode + ")";
          reject(new AppError(String(message).slice(0, 200), 502));
        });
      },
    );
    request.on("timeout", () => request.destroy(new Error("paymob timeout")));
    request.on("error", (err) => reject(err));
    request.write(payload);
    request.end();
  });

const authToken = async (settings) => {
  const data = await postJson(settings.baseUrl + "/api/auth/tokens", {
    api_key: settings.apiKey,
  });
  if (!data || !data.token) {
    throw new AppError("paymob did not send a token", 502);
  }
  return data.token;
};

const createPayment = async ({ order, user, total }) => {
  const settings = paymob();
  if (!settings.enabled) {
    throw new AppError("card payment is not enabled on this store", 400);
  }
  const amountCents = Math.round(Number(total) * 100);
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new AppError("the total is not valid for a card payment", 400);
  }
  const token = await authToken(settings);
  const name = String(user.name || "Customer")
    .trim()
    .split(" ");
  const first = name[0] || "Customer";
  const last = name.slice(1).join(" ") || "Customer";
  const created = await postJson(
    settings.baseUrl + "/api/ecommerce/orders",
    {
      auth_token: token,
      delivery_needed: false,
      amount_cents: amountCents,
      currency: "EGP",
      merchant_order_id: String(order._id),
      items: (order.items || []).map((row) => ({
        name: String(row.name || "piece").slice(0, 60),
        amount_cents: Math.round(Number(row.lineTotal || row.price || 0) * 100),
        description: "order " + String(order._id).slice(-6),
        quantity: Number(row.quantity || 1),
      })),
    },
    { Authorization: "Token " + settings.apiKey },
  );
  if (!created || !created.id) {
    throw new AppError("paymob did not create the payment order", 502);
  }
  const key = await postJson(
    settings.baseUrl + "/api/acceptance/payment_keys",
    {
      auth_token: token,
      amount_cents: amountCents,
      expiration: 3600,
      order_id: created.id,
      billing_data: {
        email: String(user.email || "customer@example.com"),
        first_name: first,
        last_name: last,
        phone_number: String(
          order.phoneSnapshot || user.phone || "01000000000",
        ),
        country: "EGY",
        city: "Cairo",
        state: "Cairo",
        street: "NA",
        building: "NA",
        floor: "NA",
        apartment: "NA",
        postal_code: "NA",
        shipping_method: "NA",
      },
      currency: "EGP",
      integration_id: Number(settings.integrationId),
      ...(settings.callbackUrl
        ? { notification_url: settings.callbackUrl }
        : {}),
      ...(settings.webUrl
        ? { redirection_url: settings.webUrl + "/orders?payment=return" }
        : {}),
    },
  );
  if (!key || !key.token) {
    throw new AppError("paymob did not send a payment key", 502);
  }
  logger.info(
    `paymob payment created for order ${String(order._id).slice(-6)}`,
  );
  return {
    paymobOrderId: String(created.id),
    iframeUrl:
      settings.baseUrl +
      "/api/acceptance/iframes/" +
      settings.iframeId +
      "?payment_token=" +
      key.token,
    mode: settings.mode,
  };
};

const hmacFields = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
];

const readPath = (object, path) =>
  path
    .split(".")
    .reduce((value, key) => (value == null ? value : value[key]), object);

const expectedHmac = (obj, secret) => {
  const joined = hmacFields
    .map((field) => {
      const value = readPath(obj, field);
      if (value === null || value === undefined) {
        return "";
      }
      if (typeof value === "boolean") {
        return value ? "true" : "false";
      }
      return String(value);
    })
    .join("");
  return crypto.createHmac("sha512", secret).update(joined).digest("hex");
};

const hmacOk = (obj, given) => {
  const settings = paymob();
  if (!settings.hmacSecret || typeof given !== "string") {
    return false;
  }
  const mine = expectedHmac(obj, settings.hmacSecret);
  const a = Buffer.from(mine.toLowerCase());
  const b = Buffer.from(String(given).toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

module.exports = { createPayment, hmacOk, expectedHmac };
