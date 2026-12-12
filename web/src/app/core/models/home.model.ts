import { IProduct } from "./product.model";

export interface IHomeSection {
  _id: string;
  title: string;
  slug: string;
  products: IProduct[];
}

export interface IAdminHomeSection {
  _id: string;
  title: string;
  slug: string;
  products: (string | IProduct)[];
  sortOrder: number;
  isVisible: boolean;
  isDeleted?: boolean;
}
