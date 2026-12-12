import { IOrder, IOrderStatusStep } from "./user.model";

export interface IAdminOrder extends IOrder {
  userName: string;
  userEmail: string;
  allowedNext: string[];
  statusHistory: IOrderStatusStep[];
}

export interface IDashboardOrder {
  _id: string;
  status: string;
  itemsCount: number;
  total: number;
  addressLabel: string;
  addressText: string;
  phone: string;
}

export interface IDashboardData {
  orders: { count: number; list: IDashboardOrder[] };
  pendingTestimonials: { count: number };
  unseenMessages: { count: number };
}
