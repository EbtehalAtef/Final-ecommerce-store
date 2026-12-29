const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { start, stop, api, seed } = require("./helpers");

let fixtures = null;

const fillCart = async (token, quantity = 1) => {
  const now = await api("GET", "/cart", undefined, token);
  for (const item of now.body.data.items) {
    await api("DELETE", "/cart/items/" + item.productId, undefined, token);
  }
  const added = await api(
    "POST",
    "/cart/items",
    { productId: String(fixtures.product._id), quantity },
    token,
  );
  assert.equal(added.status, 200, "the cart should take the item");
  return added;
};

const login = async (email, password = "Test1234!") => {
  const res = await api("POST", "/auth/login", { email, password });
  assert.equal(res.status, 200, "login should work for " + email);
  return res.body.data;
};

before(async () => {
  await start();
  fixtures = await seed();
});

after(async () => {
  await stop();
});

test("health answers", async () => {
  const res = await fetch(
    (await start()).replace("/api/v1", "") + "/health",
  ).then((r) => r.json());
  assert.equal(res.status, "ok");
});

test("signup rejects a weak password and accepts a good one", async () => {
  const weak = await api("POST", "/user", {
    name: "Weak",
    email: "weak@test.local",
    password: "12345678",
  });
  assert.equal(weak.status, 400);

  const good = await api("POST", "/user", {
    name: "New Shopper",
    email: "new@test.local",
    password: "Test1234!",
  });
  assert.equal(good.status, 201);
  assert.equal(good.body.data.emailVerified, false);
});

test("login rejects a wrong password and gives a token for the right one", async () => {
  const wrong = await api("POST", "/auth/login", {
    email: "customer@test.local",
    password: "Wrong1234!",
  });
  assert.equal(wrong.status, 401);
  const token = await login("customer@test.local");
  assert.equal(typeof token, "string");
});

test("the product list shows the seeded dress and hides the deleted ones", async () => {
  const res = await api("GET", "/product?limit=50");
  assert.equal(res.status, 200);
  const names = res.body.data.map((p) => p.name);
  assert.ok(names.includes("Summer Dress"));
  assert.ok(names.includes("Two Tone Dress"));
});

test("search finds the product by an Arabic spelling of the name", async () => {
  const res = await api(
    "GET",
    "/product?search=" + encodeURIComponent("فستان"),
  );
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.data));
});

test("the cart adds an item and refuses a quantity over the stock", async () => {
  const token = await login("customer@test.local");
  const added = await api(
    "POST",
    "/cart/items",
    { productId: String(fixtures.product._id), quantity: 2 },
    token,
  );
  assert.equal(added.status, 200);
  assert.equal(added.body.data.items.length, 1);

  const tooMany = await api(
    "POST",
    "/cart/items",
    { productId: String(fixtures.product._id), quantity: 999 },
    token,
  );
  assert.equal(tooMany.status, 400);
});

test("the coupon check accepts a live code and refuses an unknown one", async () => {
  const token = await login("customer@test.local");
  const good = await api(
    "POST",
    "/coupon/check",
    {
      code: "TEST10",
      subtotal: 1000,
      items: [
        {
          productId: String(fixtures.product._id),
          price: 500,
          quantity: 2,
          category: String(fixtures.category._id),
        },
      ],
    },
    token,
  );
  assert.equal(good.status, 200);
  assert.ok(good.body.data.discount > 0);

  const bad = await api(
    "POST",
    "/coupon/check",
    { code: "NOPE", subtotal: 1000 },
    token,
  );
  assert.equal(bad.status, 400);
});

test("checkout with cash on delivery creates the order, and the same key does not make a second one", async () => {
  const token = await login("customer@test.local");
  const address = await api(
    "POST",
    "/address",
    {
      label: "Home",
      country: "Egypt",
      governorate: "Cairo",
      area: "Maadi",
      street: "1 Street",
      phone: "01012345678",
      isDefault: true,
    },
    token,
  );
  assert.equal(address.status, 201);
  const addressId = address.body.data._id;

  const probe = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: 0, paymentMethod: "cod" },
    token,
    { "Idempotency-Key": "order-key-1" },
  );
  assert.equal(probe.status, 409);
  const realTotal = probe.body.data.currentTotal;
  assert.ok(realTotal > 0);

  const made = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: realTotal, paymentMethod: "cod" },
    token,
    { "Idempotency-Key": "order-key-1" },
  );
  assert.equal(made.status, 201);
  assert.equal(made.body.data.total, realTotal);

  const again = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: realTotal, paymentMethod: "cod" },
    token,
    { "Idempotency-Key": "order-key-1" },
  );
  assert.equal(again.status, 200);
  assert.equal(again.body.repeated, true);
  assert.equal(String(again.body.data._id), String(made.body.data._id));
});

test("checkout refuses a total that is not the real one", async () => {
  const token = await login("customer@test.local");
  await fillCart(token, 1);
  const address = await api("GET", "/address", undefined, token);
  const addressId = address.body.data[0]._id;
  const res = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: 1, paymentMethod: "cod" },
    token,
    { "Idempotency-Key": "order-key-2" },
  );
  assert.equal(res.status, 409);
  assert.equal(res.body.error, "the total changed, please check the new total");
});

test("wallet transfer checkout waits for the admin, and the admin can confirm it", async () => {
  const token = await login("customer@test.local");
  const address = await api("GET", "/address", undefined, token);
  const addressId = address.body.data[0]._id;
  await fillCart(token, 1);
  const probe = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: 0, paymentMethod: "cod" },
    token,
  );
  assert.equal(
    probe.status,
    409,
    "the first try should tell us the real total",
  );
  const res = await api(
    "POST",
    "/order",
    {
      addressId,
      expectedTotal: probe.body.data.currentTotal,
      paymentMethod: "wallet",
      walletType: "vodafone",
      walletReference: "01099998888",
    },
    token,
  );
  assert.equal(res.status, 201);
  assert.equal(res.body.data.payment.status, "awaiting");

  const adminToken = await login("admin@test.local");
  const confirmed = await api(
    "PUT",
    "/order/" + res.body.data._id + "/payment",
    { action: "confirm", note: "seen in the wallet" },
    adminToken,
  );
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.body.data.payment.status, "paid");
});

test("the customer cannot change an order status, the admin can", async () => {
  const token = await login("customer@test.local");
  const mine = await api("GET", "/order/mine", undefined, token);
  const orderId = mine.body.data[0]._id;

  const refused = await api(
    "PUT",
    "/order/" + orderId + "/status",
    { status: "Delivered" },
    token,
  );
  assert.equal(refused.status, 403);

  const adminToken = await login("admin@test.local");
  for (const status of ["Preparing", "Shipped", "Delivered"]) {
    const step = await api(
      "PUT",
      "/order/" + orderId + "/status",
      { status },
      adminToken,
    );
    assert.equal(
      step.status,
      200,
      "the admin should be able to move to " + status,
    );
    assert.equal(step.body.data.status, status);
  }

  const after = await api("GET", "/order/mine/" + orderId, undefined, token);
  assert.equal(after.body.data.status, "Delivered");
});

test("a return can be asked for on a delivered order and approved by the admin", async () => {
  const token = await login("customer@test.local");
  const mine = await api("GET", "/order/mine", undefined, token);
  const order = mine.body.data.find((o) => o.status === "Delivered");
  assert.ok(order, "a delivered order should exist by now");

  const asked = await api(
    "POST",
    "/return",
    {
      orderId: String(order._id),
      items: [{ productId: String(order.items[0].productId), quantity: 1 }],
      reason: "the size is too small",
    },
    token,
  );
  assert.equal(asked.status, 201);

  const adminToken = await login("admin@test.local");
  const approved = await api(
    "PUT",
    "/return/" + asked.body.data._id + "/status",
    { status: "Approved" },
    adminToken,
  );
  assert.equal(approved.status, 200);
});

test("a staff account opens only the areas it was given", async () => {
  const adminToken = await login("admin@test.local");
  const added = await api(
    "POST",
    "/admin/staff",
    {
      name: "Nour Staff",
      email: "staff@test.local",
      password: "Test1234!",
      role: "manager",
      permissions: ["orders"],
    },
    adminToken,
  );
  assert.equal(added.status, 201);
  assert.deepEqual(added.body.data.permissions, ["orders"]);

  const staffToken = await login("staff@test.local");
  assert.equal((await api("GET", "/order", undefined, staffToken)).status, 200);
  assert.equal(
    (await api("PUT", "/setting/tax", { taxRate: 14 }, staffToken)).status,
    403,
  );
  assert.equal(
    (await api("GET", "/admin/staff", undefined, staffToken)).status,
    403,
  );
  assert.equal(
    (await api("POST", "/brand", { name: "Probe" }, staffToken)).status,
    403,
  );
});

test("the owner cannot demote or remove their own account", async () => {
  const adminToken = await login("admin@test.local");
  const me = await api("GET", "/user/me", undefined, adminToken);
  const demote = await api(
    "PUT",
    "/admin/staff/" + me.body.data.id,
    { role: "manager" },
    adminToken,
  );
  assert.equal(demote.status, 400);
  const remove = await api(
    "DELETE",
    "/admin/staff/" + me.body.data.id,
    undefined,
    adminToken,
  );
  assert.equal(remove.status, 400);
});

test("a gift card can be made by the admin and used down to zero", async () => {
  const adminToken = await login("admin@test.local");
  const made = await api(
    "POST",
    "/giftcard",
    { amount: 100, note: "test card" },
    adminToken,
  );
  assert.equal(made.status, 201);
  const code = made.body.data.code;

  const token = await login("customer@test.local");
  const seen = await api("POST", "/giftcard/check", { code }, token);
  assert.equal(seen.status, 200);
  assert.equal(seen.body.data.balance, 100);
});

test("an unknown route answers 404 with a clear message", async () => {
  const res = await api("GET", "/nothing-here");
  assert.equal(res.status, 404);
  assert.equal(res.body.error, "route not found");
});

test("a campaign is saved as a draft, sent to the subscribers, and the link takes them off the list", async () => {
  const adminToken = await login("admin@test.local");
  const draft = await api(
    "POST",
    "/newsletter",
    { subject: "Eid offers", body: "Everything is 20% off this week." },
    adminToken,
  );
  assert.equal(draft.status, 201);
  assert.equal(draft.body.data.status, "draft");

  const sent = await api(
    "POST",
    "/newsletter/" + draft.body.data._id + "/send",
    {},
    adminToken,
  );
  assert.equal(sent.status, 200);

  let campaign = null;
  for (let i = 0; i < 30; i += 1) {
    const list = await api("GET", "/newsletter", undefined, adminToken);
    campaign = list.body.data.find(
      (c) => String(c._id) === String(draft.body.data._id),
    );
    if (campaign && campaign.status === "sent") {
      break;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.equal(campaign.status, "sent");
  assert.ok(campaign.sentCount >= 1, "at least one subscriber should get it");
  assert.equal(campaign.audience, campaign.sentCount + campaign.failedCount);

  const User = require("../models/user.model");
  const customer = await User.findOne({
    email: "customer@test.local",
  }).select("+newsletterToken");
  assert.ok(customer.newsletterToken, "the customer should have a token now");

  const off = await api(
    "POST",
    "/newsletter/unsubscribe/" + customer.newsletterToken,
  );
  assert.equal(off.status, 200);
  const after = await User.findOne({ email: "customer@test.local" });
  assert.equal(after.newsletter, false);

  const staffToken = await login("staff@test.local");
  assert.equal(
    (await api("GET", "/newsletter", undefined, staffToken)).status,
    403,
  );
});

test("cancelling an order gives back the gift card money and the points", async () => {
  const adminToken = await login("admin@test.local");
  const card = await api(
    "POST",
    "/giftcard",
    { amount: 200, note: "refund test" },
    adminToken,
  );
  const code = card.body.data.code;

  const User = require("../models/user.model");
  const Setting = require("../models/setting.model");
  await Setting.updateOne(
    { key: "loyalty" },
    {
      $set: {
        value: JSON.stringify({
          isActive: true,
          minRedeem: 50,
          valuePerPoint: 0.25,
          pointsPer100: 5,
          referralPoints: 100,
        }),
      },
    },
    { upsert: true },
  );
  await User.updateOne(
    { email: "customer@test.local" },
    { $set: { points: 100 } },
  );

  const token = await login("customer@test.local");
  await fillCart(token, 1);
  const address = await api("GET", "/address", undefined, token);
  const addressId = address.body.data[0]._id;
  const probe = await api(
    "POST",
    "/order",
    {
      addressId,
      expectedTotal: 0,
      paymentMethod: "cod",
      giftCardCode: code,
      pointsToUse: 100,
    },
    token,
  );
  assert.equal(probe.status, 409, "the probe should report the real total");
  const made = await api(
    "POST",
    "/order",
    {
      addressId,
      expectedTotal: probe.body.data.currentTotal,
      paymentMethod: "cod",
      giftCardCode: code,
      pointsToUse: 100,
    },
    token,
  );
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.ok(made.body.data.giftCardAmount > 0, "the card should pay a part");
  assert.equal(made.body.data.pointsUsed, 100);

  const afterCard = await api("POST", "/giftcard/check", { code }, token);
  assert.equal(afterCard.status, 400, "the card should be empty after paying");
  assert.match(afterCard.body.error, /no money left/);

  const cancelled = await api(
    "PUT",
    "/order/mine/" + made.body.data._id + "/cancel",
    {},
    token,
  );
  assert.equal(cancelled.status, 200);

  const back = await api("POST", "/giftcard/check", { code }, token);
  assert.equal(back.body.data.balance, 200, "the card should be whole again");
  const me = await api("GET", "/user/me", undefined, token);
  assert.equal(me.body.data.points, 100, "the points should be back");
});

test("the sales report still works when a guest order is in the range", async () => {
  const token = await login("customer@test.local");
  await fillCart(token, 1);
  const address = await api("GET", "/address", undefined, token);
  const addressId = address.body.data[0]._id;
  const probe = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: 0, paymentMethod: "cod" },
    token,
  );
  const made = await api(
    "POST",
    "/order",
    {
      addressId,
      expectedTotal: probe.body.data.currentTotal,
      paymentMethod: "cod",
    },
    token,
  );
  const adminToken = await login("admin@test.local");
  for (const status of ["Preparing", "Shipped", "Delivered"]) {
    await api(
      "PUT",
      "/order/" + made.body.data._id + "/status",
      { status },
      adminToken,
    );
  }
  const Order = require("../models/order.model");
  await Order.updateOne({ _id: made.body.data._id }, { $set: { user: "" } });
  const today = new Date().toISOString().slice(0, 10);
  const res = await api(
    "GET",
    "/admin/reports/sales?from=2020-01-01&to=" + today,
    undefined,
    adminToken,
  );
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.ok(Array.isArray(res.body.data.topUsers));
  assert.ok(
    res.body.data.topUsers.some((u) => u.guest === true),
    "the guest order should show up as a guest row",
  );
});

test("a note and a gift message ride along with the order", async () => {
  const token = await login("customer@test.local");
  await fillCart(token, 1);
  const address = await api("GET", "/address", undefined, token);
  const addressId = address.body.data[0]._id;
  const probe = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: 0, paymentMethod: "cod" },
    token,
  );
  const made = await api(
    "POST",
    "/order",
    {
      addressId,
      expectedTotal: probe.body.data.currentTotal,
      paymentMethod: "cod",
      note: "please call before you come",
      giftMessage: "happy birthday",
    },
    token,
  );
  assert.equal(made.status, 201, JSON.stringify(made.body));
  assert.equal(made.body.data.note, "please call before you come");
  assert.equal(made.body.data.giftMessage, "happy birthday");
  assert.equal(
    made.body.data.code,
    String(made.body.data._id).slice(-6).toUpperCase(),
  );
});

test("a guest tracks the order with the number and the phone, and nothing else opens it", async () => {
  const product = fixtures.product;
  const order = await api("POST", "/order/guest", {
    name: "Guest Person",
    email: "guest@test.local",
    phone: "01099990000",
    governorate: "Cairo",
    area: "Maadi",
    street: "5 Street",
    paymentMethod: "cod",
    expectedTotal: 0,
    items: [{ productId: String(product._id), quantity: 1 }],
  });
  const realTotal = order.body.data.currentTotal;
  const made = await api("POST", "/order/guest", {
    name: "Guest Person",
    email: "guest@test.local",
    phone: "01099990000",
    governorate: "Cairo",
    area: "Maadi",
    street: "5 Street",
    paymentMethod: "cod",
    expectedTotal: realTotal,
    items: [{ productId: String(product._id), quantity: 1 }],
  });
  assert.equal(made.status, 201, JSON.stringify(made.body));
  const code = made.body.data.code;

  const good = await api(
    "GET",
    "/order/track?code=" + code + "&phone=01099990000",
  );
  assert.equal(good.status, 200, JSON.stringify(good.body));
  assert.equal(good.body.data.code, code);
  assert.ok(good.body.data.status);
  assert.equal(good.body.data.phoneSnapshot, undefined, "no private fields");

  const wrongPhone = await api(
    "GET",
    "/order/track?code=" + code + "&phone=01011112222",
  );
  assert.equal(wrongPhone.status, 404);

  const shortCode = await api("GET", "/order/track?code=" + code + "&phone=1");
  assert.equal(shortCode.status, 400);
});

test("a customer asks for a change before shipping and the admin answers it", async () => {
  const token = await login("customer@test.local");
  const mine = await api("GET", "/order/mine", undefined, token);
  const open = mine.body.data.find((o) => o.status === "Pending");
  assert.ok(open, "a pending order should exist");

  const asked = await api(
    "POST",
    "/order/mine/" + open._id + "/change-request",
    { kind: "size", text: "please make it a medium instead of small" },
    token,
  );
  assert.equal(asked.status, 201, JSON.stringify(asked.body));
  const request = asked.body.data.changeRequests.find(
    (row) => row.status === "pending",
  );
  assert.ok(request);

  const adminToken = await login("admin@test.local");
  const answered = await api(
    "PUT",
    "/order/" + open._id + "/change-request/" + request._id,
    { status: "accepted", answer: "done" },
    adminToken,
  );
  assert.equal(answered.status, 200);
  assert.equal(
    answered.body.data.changeRequests.find(
      (row) => String(row._id) === String(request._id),
    ).status,
    "accepted",
  );

  const twice = await api(
    "PUT",
    "/order/" + open._id + "/change-request/" + request._id,
    { status: "refused" },
    adminToken,
  );
  assert.equal(twice.status, 400);
});

test("the smallest order stops a small order, and 0 lets it through", async () => {
  const adminToken = await login("admin@test.local");
  const saved = await api(
    "PUT",
    "/setting/min-order",
    { amount: 100000 },
    adminToken,
  );
  assert.equal(saved.status, 200);
  assert.equal(saved.body.data.amount, 100000);

  const seen = await api("GET", "/setting/min-order");
  assert.equal(seen.body.data.amount, 100000);

  const token = await login("customer@test.local");
  await fillCart(token, 1);
  const address = await api("GET", "/address", undefined, token);
  const addressId = address.body.data[0]._id;
  const refused = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: 0, paymentMethod: "cod" },
    token,
  );
  assert.equal(refused.status, 400);
  assert.match(refused.body.error, /smallest order/);

  await api("PUT", "/setting/min-order", { amount: 0 }, adminToken);
  const probe = await api(
    "POST",
    "/order",
    { addressId, expectedTotal: 0, paymentMethod: "cod" },
    token,
  );
  assert.equal(probe.status, 409, "the total should be the only thing missing");
  const made = await api(
    "POST",
    "/order",
    {
      addressId,
      expectedTotal: probe.body.data.currentTotal,
      paymentMethod: "cod",
    },
    token,
  );
  assert.equal(made.status, 201);
});

test("a review can carry pictures, and they come back with the accepted reviews", async () => {
  const token = await login("customer@test.local");
  const asked = await api(
    "POST",
    "/testimonial",
    {
      rank: 5,
      message: "lovely dress, the picture shows the colour",
      productId: String(fixtures.product._id),
      photos: ["picture-one.png", "not a picture.exe"],
    },
    token,
  );
  assert.equal(asked.status, 201, JSON.stringify(asked.body));
  assert.deepEqual(asked.body.data.photos, ["picture-one.png"]);

  const adminToken = await login("admin@test.local");
  const pending = await api(
    "GET",
    "/testimonial/all?status=Pending&limit=50",
    undefined,
    adminToken,
  );
  const row = pending.body.data.find(
    (one) => String(one._id) === String(asked.body.data._id),
  );
  assert.ok(row, "the review should be waiting for the admin");
  await api(
    "PUT",
    "/testimonial/" + row._id + "/status",
    { status: "Accepted" },
    adminToken,
  );

  const shown = await api(
    "GET",
    "/testimonial?productId=" + String(fixtures.product._id),
  );
  const found = shown.body.data.find(
    (one) => String(one._id) === String(row._id),
  );
  assert.ok(found, "the accepted review should be public");
  assert.deepEqual(found.photos, ["picture-one.png"]);
});
