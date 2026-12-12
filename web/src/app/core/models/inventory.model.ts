export interface IInventoryMovement {
  _id: string;
  createdAt: string;
  productId: string;
  productName: string;
  type: string;
  quantity: number;
  stockAfter: number;
  reason: string;
}

export interface ILowStockProduct {
  _id: string;
  name: string;
  stock: number;
}
