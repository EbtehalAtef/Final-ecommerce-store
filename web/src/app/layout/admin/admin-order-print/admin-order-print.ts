import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { cairoDate } from "../../../core/date";

interface IPrintOrder {
  _id: string;
  code?: string;
  status: string;
  createdAt: string;
  addressLabel?: string;
  addressText?: string;
  phoneSnapshot: string;
  guestName?: string;
  note?: string;
  giftMessage?: string;
  total: number;
  payment?: { method: string; status: string };
  items: {
    name: string;
    size?: string;
    color?: string;
    quantity: number;
    price: number;
  }[];
}

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-admin-order-print",
  templateUrl: "./admin-order-print.html",
})
export class AdminOrderPrint implements OnInit {
  mode = "packing";
  order: IPrintOrder | null = null;
  error = "";
  loading = true;
  private _route = inject(ActivatedRoute);
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.mode =
      this._route.snapshot.data["mode"] === "label" ? "label" : "packing";
    const id = this._route.snapshot.paramMap.get("id") || "";
    this._admin.getOne<IPrintOrder>("/order/" + id).subscribe({
      next: (res) => {
        this.order = res.data;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.error || "could not load the order";
        this.loading = false;
        this._cdr.detectChanges();
      },
    });
  }

  pieces() {
    return (this.order?.items || []).reduce(
      (sum, item) => sum + Number(item.quantity || 0),
      0,
    );
  }

  date(value?: string | null) {
    return value ? cairoDate(value) : "";
  }

  print() {
    if (typeof window !== "undefined") {
      window.print();
    }
  }
}
