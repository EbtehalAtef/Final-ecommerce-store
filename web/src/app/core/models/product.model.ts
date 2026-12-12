export interface IProduct {
  _id: string;
  name: string;
  slug: string;
  desc: string;
  price: number;
  sku?: string;
  brand?: string;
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
}

export interface IAdminProduct {
  _id: string;
  name: string;
  slug: string;
  desc: string;
  price: number;
  sku?: string | null;
  brand?: string | null;
  compareAtPrice?: number | null;
  discountPercent?: number | null;
  imgURL: string;
  images?: string[];
  attributes?: { name: string; value: string }[];
  stock: number;
  season?: string;
  category?: string;
  isAvailable: boolean;
  outOfStock?: boolean;
  stockLeft?: number | null;
  isDeleted?: boolean;
  __v?: number;
}
