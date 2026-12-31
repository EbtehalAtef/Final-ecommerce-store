import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { ShopService } from "../../../core/services/shop-service";
import { IOrder } from "../../../core/models/user.model";
import { cairoDate } from "../../../core/date";
import { TPipe } from "../../../core/i18n/t.pipe";
import { SeoService } from "../../../core/seo-service";

/**
 * One order, on its own page: the confirmation straight after checkout and the
 * place a customer comes back to for the number, the address, the payment and
 * the tracking. The return request itself stays on the orders list, which is
 * linked from here.
 */
@Component({
  imports: [TPipe, RouterLink],
  selector: "app-order-detail",
  templateUrl: "./order-detail.html",
  styleUrl: "./order-detail.css",
})
export class OrderDetail implements OnInit {
  order: IOrder | null = null;
  state: "loading" | "ready" | "failed" = "loading";
  error = "";
  isNew = false;
  cairoDate = cairoDate;

  private _route = inject(ActivatedRoute);
  private _shop = inject(ShopService);
  private _cdr = inject(ChangeDetectorRef);
  private _seo = inject(SeoService);

  ngOnInit(): void {
    this.isNew = this._route.snapshot.queryParamMap.get("new") == "1";
    const id = this._route.snapshot.paramMap.get("id") || "";
    this._shop.getMyOrder(id).subscribe({
      next: (res) => {
        this.order = res.data;
        this.state = "ready";
        this._seo.setPage({
          title: res.data.code ? "Order #" + res.data.code : "Order",
          description: "Your order at the store.",
        });
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.state = "failed";
        this.error = err.error?.error || "could not load this order";
        this._cdr.detectChanges();
      },
    });
  }

  get canReturn(): boolean {
    if (!this.order) {
      return false;
    }
    const done = ["delivered", "completed"].includes(
      String(this.order.status || "").toLowerCase(),
    );
    return done && this.order.items.some((i) => (i.returnable || 0) > 0);
  }

  get paymentLabel(): string {
    const method = String(this.order?.payment?.method || "");
    if (method == "wallet") {
      return "Wallet transfer";
    }
    if (method == "card") {
      return "Card";
    }
    if (method == "cod") {
      return "Cash on delivery";
    }
    return method || "-";
  }

  get paymentStatus(): string {
    const status = String(this.order?.payment?.status || "");
    return status && status != String(this.order?.payment?.method || "")
      ? status
      : "";
  }

  get estimate(): string {
    const from = this.order?.estimatedDeliveryFrom;
    const to = this.order?.estimatedDeliveryTo;
    if (!from && !to) {
      return "";
    }
    if (from && to) {
      return this.cairoDate(from) + " - " + this.cairoDate(to);
    }
    return this.cairoDate(String(from || to));
  }
}
