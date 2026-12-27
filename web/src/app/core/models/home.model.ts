import { IProduct } from "./product.model";

export interface IHomeSection {
  _id: string;
  title: string;
  slug: string;
  season?: string;
  products: IProduct[];
}

export interface IAdminHomeSection {
  _id: string;
  title: string;
  slug: string;
  products: (string | IProduct)[];
  season?: string;
  sortOrder: number;
  isVisible: boolean;
  isDeleted?: boolean;
}
