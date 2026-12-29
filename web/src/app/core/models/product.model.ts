export interface IVariant {
  _id: string;
  size: string;
  color: string;
  sku?: string;
  stock: number;
}

export interface IProduct {
  _id: string;
  name: string;
  slug: string;
  desc: string;
  price: number;
  sku?: string;
  brand?: string;
  weight?: number;
  ratingAvg?: number;
  ratingCount?: number;
  compareAtPrice?: number;
  discountPercent?: number | null;
  imgURL: string;
  images?: string[];
  attributes?: { name: string; value: string }[];
  season: string;
  category: string;
  isAvailable: boolean;
  outOfStock: boolean;
  stockLeft: number | null;
  hasVariants?: boolean;
  variants?: IVariant[];
}

export interface IAdminProduct {
  _id: string;
  name: string;
  slug: string;
  desc: string;
  price: number;
  sku?: string | null;
  brand?: string | null;
  weight?: number;
  compareAtPrice?: number | null;
  discountPercent?: number | null;
  imgURL: string;
  images?: string[];
  attributes?: { name: string; value: string }[];
  stock: number;
  variants?: IVariant[];
  season?: string;
  category?: string;
  isAvailable: boolean;
  outOfStock?: boolean;
  stockLeft?: number | null;
  isDeleted?: boolean;
  __v?: number;
}
