export interface IPagedResponse<T> {
  message: string;
  data: T[];
  page?: number;
  pages?: number;
  total?: number;
  actions?: string[];
}

export interface IItemResponse<T> {
  message: string;
  data: T;
}
