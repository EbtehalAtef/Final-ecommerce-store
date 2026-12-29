import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AuthService } from "../../../core/services/auth-service";
import { ShopService } from "../../../core/services/shop-service";
import { IOrder, IOrderLine, IPayment } from "../../../core/models/user.model";
import { IReturn, IRefund } from "../../../core/models/return.model";
import { cairoDate } from "../../../core/date";
import { Pager } from "../../../shared/pager/pager";
import { TPipe } from "../../../core/i18n/t.pipe";
import { HttpClient } from "@angular/common/http";
import { FormsModule } from "@angular/forms";
import { environment } from "../../../../environments/environment";

@Component({
  imports: [TPipe, RouterLink, Pager, FormsModule],
  selector: "app-orders",
  styleUrl: "./orders.css",
  templateUrl: "./orders.html",
})
export class Orders implements OnInit {
  ordersList: IOrder[] = [];
  returnsList: IReturn[] = [];
  refundsList: IRefund[] = [];
  returnForms: {
    [orderId: string]: {
      quantities: { [productId: string]: number };
      reason: string;
      message: string;
      submitting: boolean;
      invalid: { [productId: string]: string };
    };
  } = {};
  returnsPage = 1;
  returnsPages = 1;
  refundsPage = 1;
  refundsPages = 1;
  loadingReturns = false;
  loadingRefunds = false;
  returnsError = "";
  refundsError = "";
  private returnKeys: { [orderId: string]: string } = {};
  error = "";
  cancelError = "";
  changeFor = "";
  changeKind = "size";
  changeText = "";
  changeBusy = false;
  changeMsg: { [orderId: string]: string } = {};
  cancelConfirmId = "";
  cancelling: { [orderId: string]: boolean } = {};
  ordersState: "loading" | "ready" | "failed" = "loading";
  customerNote = "";
  page = 1;
  pages = 1;
  cairoDate = cairoDate;
  payingId = "";
  orderFeedback: {
    [orderId: string]: { rating: number; comment: string } | null;
  } = {};
  feedbackForms: {
    [orderId: string]: {
      rating: number;
      deliveryRating: number;
      comment: string;
      submitting: boolean;
    };
  } = {};
  feedbackError: { [orderId: string]: string } = {};

  feedbackForm(orderId: string) {
    if (!this.feedbackForms[orderId]) {
      this.feedbackForms[orderId] = {
        rating: 5,
        deliveryRating: 0,
        comment: "",
        submitting: false,
      };
    }
    return this.feedbackForms[orderId];
  }

  loadFeedback(orders: IOrder[]) {
    for (const o of orders) {
      if (o.status != "Delivered") {
        continue;
      }
      this._http
        .get<{
          data: { rating: number; comment: string } | null;
        }>(environment.apiURL + "/order/mine/" + o._id + "/feedback")
        .subscribe({
          next: (res) => {
            this.orderFeedback[o._id] = res.data;
            this._cdr.detectChanges();
          },
          error: () => {
            this.orderFeedback[o._id] = null;
          },
        });
    }
  }

  sendFeedback(o: IOrder) {
    const form = this.feedbackForm(o._id);
    if (form.submitting) {
      return;
    }
    form.submitting = true;
    this.feedbackError[o._id] = "";
    this._http
      .post<{
        data: { rating: number; comment: string };
      }>(environment.apiURL + "/order/mine/" + o._id + "/feedback", {
        rating: form.rating,
        deliveryRating: form.deliveryRating,
        comment: form.comment,
      })
      .subscribe({
        next: (res) => {
          form.submitting = false;
          this.orderFeedback[o._id] = res.data;
          this._cdr.detectChanges();
        },
        error: (err) => {
          form.submitting = false;
          this.feedbackError[o._id] =
            err.error?.error || "could not send the rating now";
          this._cdr.detectChanges();
        },
      });
  }

  paymentMethodText(payment: IPayment) {
    if (payment.method == "card") {
      return "Card";
    }
    if (payment.method == "wallet") {
      return "Wallet transfer";
    }
    return "Cash on delivery";
  }

  paymentText(payment: IPayment) {
    if (payment.status == "paid") {
      return "paid";
    }
    if (payment.status == "awaiting") {
      return "we are checking your transfer";
    }
    if (payment.status == "failed") {
      return "the payment did not go through";
    }
    if (payment.status == "cancelled") {
      return "the payment was cancelled";
    }
    if (payment.status == "cod") {
      return "you pay when it arrives";
    }
    return "waiting for the payment";
  }

  payNow(o: IOrder) {
    if (this.payingId) {
      return;
    }
    this.payingId = o._id;
    this._shop.startPayment(o._id).subscribe({
      next: (res) => {
        window.location.href = res.data.paymentUrl;
      },
      error: (err) => {
        this.payingId = "";
        this.error = err.error?.error || "could not open the payment page";
        this._cdr.detectChanges();
      },
    });
  }
  auth = inject(AuthService);
  private _shop = inject(ShopService);
  private _cdr = inject(ChangeDetectorRef);
  private _http = inject(HttpClient);

  ngOnInit(): void {
    this.load();
    this.loadReturns();
  }

  loadReturns(page = this.returnsPage) {
    if (!this.auth.isLoggedIn) {
      return;
    }
    this.returnsPage = page;
    this.loadingReturns = true;
    this.returnsError = "";
    this._shop.getMyReturns(page).subscribe({
      next: (res) => {
        this.returnsList = res.data;
        this.returnsPages = res.pages ?? 1;
        this.loadingReturns = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loadingReturns = false;
        if (err.status === 403) {
          this.returnsList = [];
          this.customerNote =
            "The orders, the returns and the refunds are for customers only. You are logged in as an admin, so there is nothing to show here.";
        } else {
          this.returnsError =
            "Your return requests could not be loaded now. Try again in a moment.";
        }
        this._cdr.detectChanges();
      },
    });
    this.loadRefunds();
  }

  loadRefunds(page = this.refundsPage) {
    if (!this.auth.isLoggedIn) {
      return;
    }
    this.refundsPage = page;
    this.loadingRefunds = true;
    this.refundsError = "";
    this._shop.getMyRefunds(page).subscribe({
      next: (res) => {
        this.refundsList = res.data;
        this.refundsPages = res.pages ?? 1;
        this.loadingRefunds = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loadingRefunds = false;
        if (err.status === 403) {
          this.refundsList = [];
        } else {
          this.refundsError =
            "Your refunds could not be loaded now. Try again in a moment.";
        }
        this._cdr.detectChanges();
      },
    });
  }

  form(orderId: string) {
    if (!this.returnForms[orderId]) {
      this.returnForms[orderId] = {
        quantities: {},
        reason: "",
        message: "",
        submitting: false,
        invalid: {},
      };
    }
    return this.returnForms[orderId];
  }

  left(o: IOrder, item: IOrderLine) {
    if (typeof item.returnable === "number") {
      return item.returnable;
    }
    let back = 0;
    for (const r of this.returnsList) {
      if (String(r.order) !== String(o._id) || r.status === "Rejected") {
        continue;
      }
      for (const row of r.items) {
        if (String(row.productId) === String(item.productId)) {
          back += row.quantity;
        }
      }
    }
    return item.quantity - back;
  }

  private savedAttempt(orderId: string) {
    try {
      const raw = sessionStorage.getItem("return-attempt:" + orderId);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  private saveAttempt(
    orderId: string,
    attempt: {
      key: string;
      items: { productId: string; quantity: number }[];
      reason: string;
    },
  ) {
    try {
      sessionStorage.setItem(
        "return-attempt:" + orderId,
        JSON.stringify(attempt),
      );
    } catch (e) {}
  }
  private clearAttempt(orderId: string) {
    try {
      sessionStorage.removeItem("return-attempt:" + orderId);
    } catch (e) {}
  }

  tickReturn(o: IOrder, item: IOrderLine, event: Event) {
    const f = this.form(o._id);
    if ((event.target as HTMLInputElement).checked) {
      const left = this.left(o, item);
      if (left < 1) {
        f.message = `All the pieces of ${item.name} are already on their way back`;
        this._cdr.detectChanges();
        return;
      }
      f.quantities[item.productId] = 1;
      delete f.invalid[item.productId];
    } else {
      delete f.quantities[item.productId];
      delete f.invalid[item.productId];
    }
    this._cdr.detectChanges();
  }

  setReturnQty(o: IOrder, item: IOrderLine, event: Event) {
    const f = this.form(o._id);
    const n = Number((event.target as HTMLInputElement).value);
    const left = this.left(o, item);
    if (!Number.isInteger(n) || n < 1 || n > left) {
      f.invalid[item.productId] =
        `Choose a number from 1 to ${left} for ${item.name}`;
      delete f.quantities[item.productId];
    } else {
      delete f.invalid[item.productId];
      f.quantities[item.productId] = n;
    }
    f.message = "";
    this._cdr.detectChanges();
  }

  hasInvalid(o: IOrder) {
    const f = this.form(o._id);
    return Object.keys(f.invalid).length > 0;
  }

  sendReturn(o: IOrder) {
    const f = this.form(o._id);
    f.message = "";
    if (f.submitting) {
      return;
    }
    const saved = this.savedAttempt(o._id);
    let items = Object.keys(f.quantities).map((productId) => ({
      productId,
      quantity: f.quantities[productId],
    }));
    let reason = f.reason.trim();
    let key = this.returnKeys[o._id];
    if (saved) {
      items = saved.items;
      reason = saved.reason;
      key = saved.key;
    }
    if (items.length == 0) {
      f.message = "Tick the items you want to send back";
      return;
    }
    if (!reason) {
      f.message = "Write why you are sending them back";
      return;
    }
    if (this.hasInvalid(o)) {
      f.message = "Fix the numbers marked in red first";
      return;
    }
    for (const row of items) {
      const item = o.items.find(
        (i) => String(i.productId) === String(row.productId),
      );
      const left = item ? this.left(o, item) : 0;
      if (
        !item ||
        !Number.isInteger(row.quantity) ||
        row.quantity < 1 ||
        row.quantity > left
      ) {
        f.message = item
          ? `Choose a number from 1 to ${left} for ${item.name}`
          : "One of the items is not in this order";
        return;
      }
    }
    if (!key) {
      key = crypto.randomUUID();
    }
    this.returnKeys[o._id] = key;
    this.saveAttempt(o._id, { key, items, reason });
    f.submitting = true;
    this._shop.requestReturn(o._id, items, reason, key).subscribe({
      next: () => {
        f.submitting = false;
        delete this.returnKeys[o._id];
        this.clearAttempt(o._id);
        f.quantities = {};
        f.reason = "";
        f.invalid = {};
        f.message = "The request was sent, the store will answer it";
        this.loadReturns();
        this._cdr.detectChanges();
      },
      error: (err) => {
        f.submitting = false;
        if (err.status >= 400 && err.status < 500) {
          delete this.returnKeys[o._id];
          this.clearAttempt(o._id);
        }
        f.message = err.error?.error || "could not send the request";
        this._cdr.detectChanges();
      },
    });
  }

  load() {
    if (!this.auth.isLoggedIn) {
      return;
    }
    this.error = "";
    if (this.ordersState != "ready") {
      this.ordersState = "loading";
    }
    this._shop.getMyOrders(this.page).subscribe({
      next: (res) => {
        this.ordersList = res.data;
        this.pages = res.pages ?? 1;
        this.ordersState = "ready";
        this.restoreForms();
        this.loadFeedback(res.data || []);
        if (this.page > this.pages) {
          this.page = this.pages;
          this.load();
          return;
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.ordersList = [];
        if (err.status === 403) {
          this.customerNote =
            "The orders, the returns and the refunds are for customers only. You are logged in as an admin, so there is nothing to show here.";
          this.ordersState = "ready";
        } else {
          this.error =
            "Your orders could not be loaded now. Try again in a moment.";
          this.ordersState = "failed";
        }
        this._cdr.detectChanges();
      },
    });
  }

  private restoreForms() {
    for (const o of this.ordersList) {
      const saved = this.savedAttempt(o._id);
      if (!saved) {
        continue;
      }
      const f = this.form(o._id);
      f.reason = saved.reason;
      f.quantities = {};
      for (const row of saved.items) {
        f.quantities[row.productId] = row.quantity;
      }
      f.message =
        "This request was not confirmed yet. Send it again to finish it.";
    }
  }

  asValue(event: Event) {
    return (event.target as HTMLInputElement).value;
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }

  askCancel(o: IOrder) {
    this.cancelError = "";
    this.cancelConfirmId = o._id;
  }

  clearCancel() {
    this.cancelConfirmId = "";
  }

  cancel(o: IOrder) {
    if (this.cancelling[o._id]) {
      return;
    }
    this.cancelError = "";
    this.cancelling[o._id] = true;
    this._shop.cancelOrder(o._id).subscribe({
      next: () => {
        this.cancelling[o._id] = false;
        this.cancelConfirmId = "";
        this.load();
      },
      error: (err) => {
        this.cancelling[o._id] = false;
        this.cancelConfirmId = "";
        this.cancelError = err.error?.error || "could not cancel this order";
        this.load();
        this._cdr.detectChanges();
      },
    });
  }

  askChange(o: IOrder) {
    this.changeFor = this.changeFor == o._id ? "" : o._id;
    this.changeKind = "size";
    this.changeText = "";
  }

  sendChange(o: IOrder) {
    if (this.changeBusy) {
      return;
    }
    if (this.changeText.trim().length < 3) {
      this.changeMsg[o._id] = "Write what you want changed first.";
      return;
    }
    this.changeBusy = true;
    this.changeMsg[o._id] = "";
    this._http
      .post<{ message: string }>(
        environment.apiURL + "/order/mine/" + o._id + "/change-request",
        { kind: this.changeKind, text: this.changeText },
      )
      .subscribe({
        next: () => {
          this.changeBusy = false;
          this.changeFor = "";
          this.changeText = "";
          this.changeMsg[o._id] = "The store will look at it.";
          this.load();
        },
        error: (err) => {
          this.changeBusy = false;
          this.changeMsg[o._id] =
            err.error?.error || "could not send the request";
          this._cdr.detectChanges();
        },
      });
  }
}
