const adminTransitions = {
  Pending: ["Preparing", "Rejected", "Cancelled by Admin"],
  Preparing: ["Shipped", "Cancelled by Admin"],
  Shipped: ["Delivered", "Failed Delivery", "Returned"],
  "Failed Delivery": ["Returned"],
  Delivered: ["Refund"],
  Returned: ["Refund"],
  Rejected: [],
  "Cancelled by Admin": [],
  "Cancelled by User": [],
  Refund: [],
};
const customerTransitions = {
  Pending: ["Cancelled by User"],
  Preparing: ["Cancelled by User"],
};
const allowedNext = (status) => adminTransitions[status] || [];
const canMove = (from, to, byCustomer) =>
  ((byCustomer ? customerTransitions : adminTransitions)[from] || []).includes(
    to,
  );
module.exports = {
  adminTransitions,
  customerTransitions,
  allowedNext,
  canMove,
};
