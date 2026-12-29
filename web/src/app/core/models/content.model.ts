export interface ITestimonial {
  _id: string;
  name: string;
  rank: number;
  message: string;
  productId?: string;
  productName?: string;
  verifiedPurchase?: boolean;
  photos?: string[];
  status?: string;
  createdAt?: string;
}

export interface IFaq {
  _id: string;
  question: string;
  answer: string;
  order?: number;
}

export interface IPage {
  slug: string;
  title: string;
  content: string;
}

export interface ISocial {
  _id: string;
  name: string;
  url: string;
}

export interface IStore {
  logo: string;
  storeName: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  heroTitle: string;
  heroText: string;
  heroImage: string;
  heroImageSummer?: string;
  heroImageWinter?: string;
}

export interface INotification {
  _id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}
