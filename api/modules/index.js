const domains = [
  {
    name: "auth",
    path: "/api/v1/auth",
    route: "../routes/auth.route",
    controller: "../controllers/auth.controller",
  },
  {
    name: "user",
    path: "/api/v1/user",
    route: "../routes/user.route",
    controller: "../controllers/user.controller",
  },
  {
    name: "address",
    path: "/api/v1/address",
    route: "../routes/address.route",
    controller: "../controllers/address.controller",
  },
  {
    name: "category",
    path: "/api/v1/category",
    route: "../routes/category.route",
    controller: "../controllers/category.controller",
  },
  {
    name: "product",
    path: "/api/v1/product",
    route: "../routes/product.route",
    controller: "../controllers/product.controller",
  },
  {
    name: "brand",
    path: "/api/v1/brand",
    route: "../routes/brand.route",
    controller: "../controllers/brand.controller",
  },
  {
    name: "bundle",
    path: "/api/v1/bundle",
    route: "../routes/bundle.route",
    controller: "../controllers/bundle.controller",
  },
  {
    name: "coupon",
    path: "/api/v1/coupon",
    route: "../routes/coupon.route",
    controller: "../controllers/coupon.controller",
    service: "../services/coupon.service",
  },
  {
    name: "home",
    path: "/api/v1/home",
    route: "../routes/home.route",
    controller: "../controllers/home.controller",
  },
  {
    name: "cart",
    path: "/api/v1/cart",
    route: "../routes/cart.route",
    controller: "../controllers/cart.controller",
    service: "../services/cart.service",
  },
  {
    name: "order",
    path: "/api/v1/order",
    route: "../routes/order.route",
    controller: "../controllers/order.controller",
    service: "../services/order.service",
  },
  {
    name: "testimonial",
    path: "/api/v1/testimonial",
    route: "../routes/testimonial.route",
    controller: "../controllers/testimonial.controller",
  },
  {
    name: "contact",
    path: "/api/v1/contact",
    route: "../routes/contact.route",
    controller: "../controllers/message.controller",
  },
  {
    name: "faq",
    path: "/api/v1/faq",
    route: "../routes/faq.route",
    controller: "../controllers/faq.controller",
  },
  {
    name: "page",
    path: "/api/v1/page",
    route: "../routes/page.route",
    controller: "../controllers/page.controller",
  },
  {
    name: "social",
    path: "/api/v1/social",
    route: "../routes/social.route",
    controller: "../controllers/social.controller",
  },
  {
    name: "setting",
    path: "/api/v1/setting",
    route: "../routes/setting.route",
    controller: "../controllers/setting.controller",
  },
  {
    name: "notification",
    path: "/api/v1/notification",
    route: "../routes/notification.route",
    controller: "../controllers/notification.controller",
  },
  {
    name: "wishlist",
    path: "/api/v1/wishlist",
    route: "../routes/wishlist.route",
    controller: "../controllers/wishlist.controller",
  },
  {
    name: "inventory",
    path: "/api/v1/inventory",
    route: "../routes/inventory.route",
    controller: "../controllers/inventory.controller",
    service: "../services/inventory.service",
  },
  {
    name: "return",
    path: "/api/v1/return",
    route: "../routes/return.route",
    controller: "../controllers/return.controller",
    service: "../services/return.service",
  },
  {
    name: "refund",
    path: "/api/v1/refund",
    route: "../routes/refund.route",
    controller: "../controllers/refund.controller",
  },
  {
    name: "payment",
    path: "/api/v1/payment",
    route: "../routes/payment.route",
    controller: "../controllers/payment.controller",
  },
  {
    name: "question",
    path: "/api/v1/question",
    route: "../routes/question.route",
    controller: "../controllers/question.controller",
  },
  {
    name: "giftcard",
    path: "/api/v1/giftcard",
    route: "../routes/giftcard.route",
    controller: "../controllers/giftcard.controller",
  },
  {
    name: "admin",
    path: "/api/v1/admin",
    route: "../routes/admin.route",
    controller: "../controllers/admin.controller",
    service: "../services/database.service",
  },
];

const loaded = domains.map((d) => ({
  name: d.name,
  path: d.path,
  router: require(d.route),
  controller: require(d.controller),
  service: d.service ? require(d.service) : null,
}));

module.exports = loaded;
module.exports.domains = domains.map((d) => ({
  name: d.name,
  path: d.path,
  hasService: !!d.service,
}));
