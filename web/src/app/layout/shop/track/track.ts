import { ChangeDetectorRef, Component, OnInit, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute } from "@angular/router";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";
import { cairoDate } from "../../../core/date";

interface ITrackedOrder {
  code: string;
  status: string;
  createdAt: string;
  itemsCount: number;
  total: number;
  payment: { method: string; status: string };
  shipping: { company: string; trackingNumber: string; status: string };
  estimatedDeliveryFrom?: string | null;
  estimatedDeliveryTo?: string | null;
  history: { status: string; at: string }[];
}

@Component({
  imports: [TPipe, FormsModule],
  selector: "app-track",
  templateUrl: "./track.html",
})
export class Track implements OnInit {
  code = "";
  phone = "";
  busy = false;
  error = "";
  order: ITrackedOrder | null = null;
  private _http = inject(HttpClient);
  private _cdr = inject(ChangeDetectorRef);
  private _route = inject(ActivatedRoute);

  ngOnInit(): void {
    // the order page, My Orders and the footer link here with the number ready
    const code = this._route.snapshot.queryParamMap.get("order") || "";
    if (code) {
      this.code = code;
      this._cdr.detectChanges();
    }
  }

  look() {
    if (this.busy) {
      return;
    }
    this.error = "";
    this.order = null;
    if (!this.code.trim() || !this.phone.trim()) {
      this.error = "Write the order number and the phone you ordered with.";
      this._cdr.detectChanges();
      return;
    }
    this.busy = true;
    this._http
      .get<{ data: ITrackedOrder }>(
        environment.apiURL +
          "/order/track?code=" +
          encodeURIComponent(this.code.trim()) +
          "&phone=" +
          encodeURIComponent(this.phone.trim()),
      )
      .subscribe({
        next: (res) => {
          this.busy = false;
          this.order = res.data;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.busy = false;
          this.error = err.error?.error || "could not find this order";
          this._cdr.detectChanges();
        },
      });
  }

  date(value?: string | null) {
    return value ? cairoDate(value) : "";
  }
}
