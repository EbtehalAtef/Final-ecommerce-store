export interface IGuestCartItem {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  quantity: number;
  price: number;
}

export interface ICartRow {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  variantLabel?: string;
  name: string;
  slug: string;
  imgURL: string;
  category?: string;
  weight?: number;
  bundleSaving?: number;
  quantity: number;
  priceWhenAdded: number;
  currentPrice: number;
  isPriceChanged: boolean;
  priceChange: string | null;
  isUnavailable: boolean;
  reason?: string | null;
  overStock?: boolean;
  stockLeft?: number | null;
}

export interface ICouponQuote {
  code: string;
  type: string;
  value: number;
  discount: number;
  couponDiscount: number;
  autoDiscount: number;
  applied: {
    promotion: string;
    name: string;
    saving: number;
    pieces: number;
  }[];
  subtotal: number;
  taxRate: number;
  tax: number;
  total: number;
  finalTotal: number;
}
