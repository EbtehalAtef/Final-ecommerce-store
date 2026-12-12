export interface ICategory {
  _id: string;
  name: string;
  slug: string;
  parent: string | null;
  isVisible?: boolean;
  imgURL?: string;
  isDeleted?: boolean;
}
