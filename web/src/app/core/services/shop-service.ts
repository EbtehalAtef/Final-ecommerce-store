import { environment } from "../../../environments/environment";
import { HttpClient, HttpHeaders } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { ICartRow, ICouponQuote } from "../models/cart.model";
import { IAddress, IAddressInput, IOrder } from "../models/user.model";
import { IItemResponse, IPagedResponse } from "../models/api.model";
import { IRefund, IReturn } from "../models/return.model";
import { customerOnly } from "../customer-only";

@Service()
export class ShopService {
  private apiURL = environment.apiURL;
  private _http = inject(HttpClient);

  getCart() {
    return this._http.get<{
      message: string;
      data: { items: ICartRow[]; hasPriceChanges: boolean; taxRate: number };
    }>(this.apiURL + "/cart", { context: customerOnly() });
  }
  addItem(productId: string, variantId?: string, quantity?: number) {
    return this._http.post(
      this.apiURL + "/cart/items",
      { productId, quantity: quantity || 1, variantId: variantId || "" },
      { context: customerOnly() },
    );
  }
  mergeCart(
    items: {
      productId: string;
      variantId?: string;
      quantity: number;
      price?: number;
    }[],
  ) {
    return this._http.post<{
      message: string;
      notes?: string[];
      data: { merged?: string[]; failed?: string[] };
    }>(this.apiURL + "/cart/merge", { items }, { context: customerOnly() });
  }
  setQuantity(productId: string, quantity: number, variantId?: string) {
    return this._http.put(
      this.apiURL + "/cart/items/" + productId,
      { quantity, variantId: variantId || "" },
      { context: customerOnly() },
    );
  }
  saveForLater(productId: string, saved: boolean, variantId?: string) {
    return this._http.put<IItemResponse<unknown>>(
      this.apiURL + "/cart/items/" + productId + "/save-for-later",
      { saved, variantId: variantId || "" },
    );
  }
  deleteItem(productId: string, variantId?: string) {
    return this._http.delete(this.apiURL + "/cart/items/" + productId, {
      context: customerOnly(),
      params: variantId ? { variantId } : {},
    });
  }
  acceptPrices(productId: string, variantId?: string) {
    return this._http.post(
      this.apiURL + "/cart/accept-prices",
      { productId, variantId: variantId || "" },
      { context: customerOnly() },
    );
  }

  getAddresses() {
    return this._http.get<{ message: string; data: IAddress[] }>(
      this.apiURL + "/address",
    );
  }
  addAddress(body: IAddressInput) {
    return this._http.post(this.apiURL + "/address", body);
  }
  updateAddress(id: string, body: IAddressInput) {
    return this._http.put(this.apiURL + "/address/" + id, body);
  }
  deleteAddress(id: string) {
    return this._http.delete(this.apiURL + "/address/" + id);
  }

  checkCoupon(body: {
    code: string;
    subtotal: number;
    items: {
      productId: string;
      price: number;
      quantity: number;
      category?: string;
      bundleSaving?: number;
    }[];
  }) {
    return this._http.post<{ message: string; data: ICouponQuote }>(
      this.apiURL + "/coupon/check",
      body,
      { context: customerOnly() },
    );
  }

  giftCardBalance(code: string) {
    return this._http.post<{
      message: string;
      data: { code: string; balance: number };
    }>(this.apiURL + "/giftcard/check", { code });
  }

  loyaltySettings() {
    return this._http.get<{
      message: string;
      data: {
        isActive: boolean;
        pointsPer100: number;
        valuePerPoint: number;
        minRedeem: number;
      };
    }>(this.apiURL + "/setting/loyalty");
  }

  shippingSettings() {
    return this._http.get<{
      message: string;
      data: {
        zones: {
          governorate: string;
          governorateEn: string;
          fee: number;
          etaFrom: number;
          etaTo: number;
        }[];
        fallback: { fee: number; etaFrom: number; etaTo: number };
        freeOver: number;
        weight?: {
          isActive: boolean;
          includedKg: number;
          perKg: number;
          maxFee: number;
        };
        international?: {
          isActive: boolean;
          countries: {
            country: string;
            countryEn: string;
            fee: number;
            etaFrom: number;
            etaTo: number;
          }[];
        };
      };
    }>(this.apiURL + "/setting/shipping");
  }

  shippingQuote(
    governorate: string,
    subtotal: number,
    weightKg = 0,
    country = "",
  ) {
    return this._http.get<{
      message: string;
      data: {
        fee: number;
        etaFrom: number;
        etaTo: number;
        zone: string;
        known: boolean;
        free: boolean;
        weightKg: number;
        weightExtra: number;
        available: boolean;
        message: string;
        outsideEgypt: boolean;
        country: string;
      };
    }>(this.apiURL + "/setting/shipping/quote", {
      params: {
        governorate: governorate || "",
        subtotal: String(subtotal || 0),
        weight: String(weightKg || 0),
        country: country || "",
      },
    });
  }

  getPaymentConfig() {
    return this._http.get<{
      message: string;
      data: {
        card: boolean;
        mode: string;
        cashOnDelivery: boolean;
        wallet: {
          enabled: boolean;
          vodafone: string;
          instapay: string;
          note: string;
        };
      };
    }>(this.apiURL + "/payment/config");
  }
  startPayment(orderId: string) {
    return this._http.post<{
      message: string;
      data: { paymentUrl: string; mode: string };
    }>(
      this.apiURL + "/payment/start",
      { orderId },
      { context: customerOnly() },
    );
  }
  placeOrder(
    addressId: string,
    phone: string,
    expectedTotal: number,
    key: string,
    couponCode: string,
    paymentMethod: string,
    wallet?: { walletType: string; walletReference: string },
    pointsToUse?: number,
    extra?: { note?: string; giftMessage?: string; giftCardCode?: string },
  ) {
    return this._http.post<{ message: string; data: IOrder }>(
      this.apiURL + "/order",
      {
        addressId,
        phone,
        expectedTotal,
        couponCode: couponCode || "",
        paymentMethod: paymentMethod || "cod",
        walletType: wallet?.walletType || "",
        walletReference: wallet?.walletReference || "",
        pointsToUse: pointsToUse || 0,
        note: extra?.note || "",
        giftMessage: extra?.giftMessage || "",
        giftCardCode: extra?.giftCardCode || "",
      },
      {
        headers: new HttpHeaders({ "Idempotency-Key": key }),
        context: customerOnly(),
      },
    );
  }
  placeGuestOrder(body: {
    name: string;
    email: string;
    phone: string;
    country?: string;
    governorate: string;
    area: string;
    street: string;
    floor: string;
    items: { productId: string; variantId?: string; quantity: number }[];
    expectedTotal: number;
    paymentMethod: string;
    walletType?: string;
    walletReference?: string;
    couponCode?: string;
    giftCardCode?: string;
    note?: string;
    giftMessage?: string;
  }) {
    return this._http.post<{ message: string; data: IOrder }>(
      this.apiURL + "/order/guest",
      body,
    );
  }

  getMyOrdersForChoice() {
    return this._http.get<{
      message: string;
      data: IOrder[];
      page: number;
      pages: number;
      total: number;
    }>(this.apiURL + "/order/mine?limit=50", { context: customerOnly() });
  }
  getMyOrders(page: number) {
    return this._http.get<{
      message: string;
      data: IOrder[];
      page: number;
      pages: number;
      total: number;
    }>(this.apiURL + "/order/mine?page=" + page, { context: customerOnly() });
  }
  getMyOrder(id: string) {
    return this._http.get<{ message: string; data: IOrder }>(
      this.apiURL + "/order/mine/" + id,
      { context: customerOnly() },
    );
  }
  cancelOrder(id: string) {
    return this._http.put(
      this.apiURL + "/order/mine/" + id + "/cancel",
      {},
      { context: customerOnly() },
    );
  }
  requestReturn(
    orderId: string,
    items: { productId: string; quantity: number }[],
    reason: string,
    key: string,
  ) {
    return this._http.post<IItemResponse<IReturn>>(
      this.apiURL + "/return",
      { orderId, items, reason },
      { headers: { "Idempotency-Key": key }, context: customerOnly() },
    );
  }
  getMyReturns(page: number) {
    return this._http.get<IPagedResponse<IReturn>>(
      this.apiURL + "/return/mine?page=" + page,
      { context: customerOnly() },
    );
  }
  getMyRefunds(page: number) {
    return this._http.get<IPagedResponse<IRefund>>(
      this.apiURL + "/refund/mine?page=" + page,
      { context: customerOnly() },
    );
  }

  sendMessage(message: string, orderId?: string) {
    return this._http.post(
      this.apiURL + "/contact",
      { message, ...(orderId ? { orderId } : {}) },
      { context: customerOnly() },
    );
  }
  sendTestimonial(
    name: string,
    rank: number,
    message: string,
    productId?: string,
    photos?: string[],
  ) {
    return this._http.post(
      this.apiURL + "/testimonial",
      {
        name,
        rank,
        message,
        ...(productId ? { productId } : {}),
        ...(photos && photos.length ? { photos } : {}),
      },
      { context: customerOnly() },
    );
  }

  uploadReviewPhoto(file: File) {
    const body = new FormData();
    body.append("img", file);
    return this._http.post<{ data: { name: string } }>(
      this.apiURL + "/testimonial/photo",
      body,
      { context: customerOnly() },
    );
  }
}
