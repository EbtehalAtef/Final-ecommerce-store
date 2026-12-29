import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { IOrder, IOrderLine, IPayment } from "../../../core/models/user.model";
import { ContentService } from "../../../core/services/content-service";
import { cairoDate } from "../../../core/date";
import { TPipe } from "../../../core/i18n/t.pipe";
import { I18nService } from "../../../core/i18n/i18n.service";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-invoice",
  styleUrl: "./invoice.css",
  templateUrl: "./invoice.html",
})
export class Invoice implements OnInit {
  order: IOrder | null = null;
  loading = true;
  error = "";
  storeName = "Store";
  storePhone = "";
  storeEmail = "";
  storeAddress = "";
  logo = "";
  i18n = inject(I18nService);
  private _route = inject(ActivatedRoute);
  private _http = inject(HttpClient);
  private _content = inject(ContentService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    const id = this._route.snapshot.paramMap.get("id") || "";
    this._content.getStoreData().subscribe((store) => {
      this.storeName = store.storeName || "Store";
      this.storePhone = store.contactPhone || "";
      this.storeEmail = store.contactEmail || "";
      this.storeAddress = store.contactAddress || "";
      const logo = store.logo || "";
      this.logo = logo.startsWith("/")
        ? environment.apiURL.replace(/\/api\/v1$/, "") + logo
        : logo;
      this._cdr.detectChanges();
    });
    this._content.refreshStore();
    this._http
      .get<{ message: string; data: IOrder }>(
        environment.apiURL + "/order/mine/" + id,
      )
      .subscribe({
        next: (res) => {
          this.order = res.data;
          this.loading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.error = err.error?.error || "could not load the invoice";
          this.loading = false;
          this._cdr.detectChanges();
        },
      });
  }

  lineName(line: IOrderLine) {
    return line.name;
  }

  // The line total is the money for the pieces only: quantity x price.
  // Tax and shipping stay in the summary at the bottom, so nothing is counted
  // twice on the page.
  lineTotal(line: IOrderLine) {
    const pieces = Number(line.price || 0) * Number(line.quantity || 0);
    return Math.round(pieces * 100) / 100;
  }

  variantText(line: IOrderLine) {
    const parts = [line.size, line.color].filter((x) => !!x);
    return parts.join(" / ");
  }

  paymentText(payment?: IPayment) {
    if (!payment) {
      return "cash on delivery";
    }
    if (payment.method == "card") {
      return payment.status == "paid" ? "paid by card" : "card payment";
    }
    if (payment.method == "wallet") {
      return payment.status == "paid"
        ? "paid by a wallet transfer"
        : "wallet transfer";
    }
    return "cash on delivery";
  }

  date(value?: string | null) {
    return value ? cairoDate(value) : "";
  }

  print() {
    window.print();
  }
}
