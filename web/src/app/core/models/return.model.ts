export interface IReturnItem {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  name: string;
  quantity: number;
  price: number;
  stockBack: boolean;
}

export interface IReturnHistory {
  status: string;
  by: string;
  byRole: string;
  note: string;
  at: string;
}

export interface IReturn {
  _id: string;
  order: string;
  items: IReturnItem[];
  reason: string;
  amount: number;
  status: string;
  adminNote: string;
  pickup?: {
    scheduledFor?: string | null;
    window?: string;
    note?: string;
    setAt?: string | null;
    setBy?: string;
  };
  history: IReturnHistory[];
  createdAt: string;
}

export interface IRefundAttempt {
  at: string;
  by: string;
  result: string;
  method?: string;
  amount?: number;
  note: string;
  reference: string;
}

export interface IRefund {
  _id: string;
  order: string;
  amount: number;
  method: string;
  status: string;
  note: string;
  attempts: IRefundAttempt[];
  createdAt: string;
}

export interface IAdminReturn extends IReturn {
  refundMethod?: string;
  damagedMap?: { [productId: string]: number };
}

export interface IAdminRefund extends IRefund {
  chosenMethod?: string;
  reference?: string;
}

export interface IReturnDecision {
  status: string;
  refundMethod?: string;
  damaged?: { [productId: string]: number };
  adminNote?: string;
}

export interface IRefundPayment {
  status: string;
  method: string;
  reference?: string;
}
