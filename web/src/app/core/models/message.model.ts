export interface IMessageOrder {
  _id: string;
  shortId: string;
  status: string;
  total: number;
}

export interface IMessage {
  _id: string;
  name: string;
  email: string;
  message: string;
  orderId?: string;
  isSeen: boolean;
  status: string;
  createdAt: string;
  order?: IMessageOrder | null;
}
