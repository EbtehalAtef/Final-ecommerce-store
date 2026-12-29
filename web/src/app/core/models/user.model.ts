export interface IUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  permissions?: string[];
  points?: number;
  referralCode?: string;
  emailVerified?: boolean;
  newsletter?: boolean;
}

export interface IAddress {
  _id: string;
  label: string;
  country: string;
  governorate: string;
  area: string;
  street: string;
  floor?: string;
  phone?: string;
  isDefault: boolean;
}

export function addressText(a: IAddress): string {
  let text = [a.street, a.area, a.governorate, a.country]
    .filter((p) => p)
    .join(", ");
  if (a.floor) {
    text = text + " - Floor " + a.floor;
  }
  return text;
}

export interface IAddressInput {
  label?: string | null;
  country?: string | null;
  governorate?: string | null;
  area?: string | null;
  street?: string | null;
  floor?: string | null;
  phone?: string | null;
  isDefault?: boolean;
}

export interface IOrderLine {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  name: string;
  quantity: number;
  price: number;
  lineSubtotal?: number;
  lineTotal?: number;
  returnable?: number;
}

export interface IOrderStatusStep {
  from: string | null;
  to: string;
  byRole: string;
  at: string;
}

export interface IShippingStep {
  status: string;
  at: string;
  by?: string;
}

export interface IPayment {
  method: string;
  status: string;
  provider?: string;
  walletType?: string;
  reference?: string;
  mode?: string;
  paidAt?: string;
  lastError?: string;
}

export interface IShipping {
  company: string;
  trackingNumber: string;
  status: string;
  history: IShippingStep[];
}

export interface IOrderChangeRequest {
  _id?: string;
  kind: string;
  text: string;
  status: string;
  answer?: string;
  at?: string;
}

export interface IOrder {
  _id: string;
  code?: string;
  note?: string;
  giftMessage?: string;
  changeRequests?: IOrderChangeRequest[];
  guestName?: string;
  customerName?: string;
  items: IOrderLine[];
  addressLabel: string;
  addressText: string;
  phoneSnapshot: string;
  subtotal?: number;
  taxRate?: number;
  tax?: number;
  discount?: number;
  shippingFee?: number;
  shippingZone?: string;
  estimatedDeliveryFrom?: string | null;
  estimatedDeliveryTo?: string | null;
  total: number;
  status: string;
  allowedNext?: string[];
  statusHistory?: IOrderStatusStep[];
  shipping?: IShipping;
  payment?: IPayment;
  createdAt: string;
}
