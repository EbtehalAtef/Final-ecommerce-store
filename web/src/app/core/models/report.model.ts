export interface IReportProduct {
  productId: string;
  name: string;
  quantity: number;
  total: number;
}

export interface IReportCancellation {
  ordersCreated: number;
  cancelledByUser: number;
  cancelledByAdmin: number;
  rejected: number;
  cancellationRate: number;
}

export interface IReportUser {
  guest?: boolean;
  name: string;
  email: string;
  totalSpent: number;
  totalPurchases: number;
  totalQuantity: number;
}

export interface IReportMonth {
  year: number;
  month: number;
  totalRevenue: number;
  totalPurchases: number;
  totalQuantity: number;
}

export interface IReportMoney {
  basis: string;
  grossSales: number;
  discounts: number;
  returns: number;
  returnsCount: number;
  netSales: number;
  costTotal: number;
  margin: number;
  marginPercent: number;
  note: string;
}

export interface ISalesReport {
  ordersCount: number;
  itemsSold: number;
  totalSales: number;
  discounts?: number;
  money?: IReportMoney;
  products?: IReportProduct[];
  cancellation?: IReportCancellation;
  topUsers?: IReportUser[];
  monthlySales?: IReportMonth[];
}
