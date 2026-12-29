import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { AdminService } from "../../../core/services/admin-service";
import { cairoDate } from "../../../core/date";
import { Pager } from "../../../shared/pager/pager";
import { IAdminOrder } from "../../../core/models/order.model";
import { EmptyState } from "../../../shared/empty-state/empty-state";
import { TPipe } from "../../../core/i18n/t.pipe";
import { RouterLink } from "@angular/router";

@Component({
  imports: [TPipe, Pager, EmptyState, RouterLink],
  selector: "app-admin-orders",
  templateUrl: "./admin-orders.html",
})
export class AdminOrders implements OnInit {
  ordersList: IAdminOrder[] = [];
  statuses = [
    "Pending",
    "Preparing",
    "Shipped",
    "Delivered",
    "Failed Delivery",
    "Returned",
    "Rejected",
    "Cancelled by Admin",
    "Cancelled by User",
    "Refund",
  ];
  shippingStatuses = ["Prepared", "Shipped", "In Transit", "Delivered"];
  shipDraft: Record<
    string,
    { company: string; trackingNumber: string; status: string }
  > = {};
  shipBusy = "";
  message = "";
  filterStatus = "";
  filterFrom = "";
  filterTo = "";
  filterCustomer = "";
  loadError = "";
  page = 1;
  pages = 1;
  cairoDate = cairoDate;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  private readonly savedKey = "admin-orders-filters";

  ngOnInit(): void {
    this.restoreFilters();
    this.load();
  }

  private restoreFilters() {
    try {
      const raw = localStorage.getItem(this.savedKey);
      if (!raw) {
        return;
      }
      const saved = JSON.parse(raw);
      this.filterStatus = saved.status || "";
      this.filterFrom = saved.from || "";
      this.filterTo = saved.to || "";
      this.filterCustomer = saved.customer || "";
    } catch (error) {}
  }

  private saveFilters() {
    try {
      localStorage.setItem(
        this.savedKey,
        JSON.stringify({
          status: this.filterStatus,
          from: this.filterFrom,
          to: this.filterTo,
          customer: this.filterCustomer,
        }),
      );
    } catch (error) {}
  }

  load() {
    let query = "/order?page=" + this.page;
    if (this.filterStatus) {
      query = query + "&status=" + encodeURIComponent(this.filterStatus);
    }
    if (this.filterFrom) {
      query = query + "&from=" + this.filterFrom;
    }
    if (this.filterTo) {
      query = query + "&to=" + this.filterTo;
    }
    if (this.filterCustomer.trim()) {
      query =
        query + "&customer=" + encodeURIComponent(this.filterCustomer.trim());
    }
    this._admin.getList<IAdminOrder>(query).subscribe({
      next: (res) => {
        this.loadError = "";
        this.ordersList = res.data;
        this.pages = res.pages ?? 1;
        if (this.page > this.pages) {
          this.page = this.pages;
          this.load();
          return;
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loadError = err.error?.error || "could not load the orders";
        this._cdr.detectChanges();
      },
    });
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }

  filter(event: Event) {
    this.filterStatus = (event.target as HTMLInputElement).value;
    this.page = 1;
    this.saveFilters();
    this.load();
  }

  applyFilters(from: string, to: string, customer: string) {
    this.filterFrom = from;
    this.filterTo = to;
    this.filterCustomer = customer;
    this.page = 1;
    this.saveFilters();
    this.load();
  }

  clearFilters() {
    this.filterStatus = "";
    this.filterFrom = "";
    this.filterTo = "";
    this.filterCustomer = "";
    this.page = 1;
    this.saveFilters();
    this.load();
  }

  draftOf(o: IAdminOrder) {
    if (!this.shipDraft[o._id]) {
      this.shipDraft[o._id] = {
        company: o.shipping?.company || "",
        trackingNumber: o.shipping?.trackingNumber || "",
        status: o.shipping?.status || "",
      };
    }
    return this.shipDraft[o._id];
  }

  setShip(
    o: IAdminOrder,
    field: "company" | "trackingNumber" | "status",
    event: Event,
  ) {
    const draft = this.draftOf(o);
    draft[field] = (event.target as HTMLInputElement).value;
  }

  payNote: Record<string, string> = {};
  payBusy = "";

  setPayNote(o: IAdminOrder, event: Event) {
    this.payNote[o._id] = (event.target as HTMLInputElement).value;
  }

  settlePayment(o: IAdminOrder, action: "confirm" | "reject") {
    if (this.payBusy) {
      return;
    }
    const note = String(this.payNote[o._id] || "").trim();
    if (action == "reject" && note.length < 3) {
      this.message = "Write why the transfer is rejected.";
      this._cdr.detectChanges();
      return;
    }
    this.message = "";
    this.payBusy = o._id;
    this._admin
      .update("/order/" + o._id + "/payment", { action, note })
      .subscribe({
        next: () => {
          this.payBusy = "";
          delete this.payNote[o._id];
          this.load();
        },
        error: (err) => {
          this.payBusy = "";
          this.message = err.error?.error || "could not update the payment";
          this._cdr.detectChanges();
        },
      });
  }

  saveShipping(o: IAdminOrder) {
    if (this.shipBusy) {
      return;
    }
    this.message = "";
    const draft = this.draftOf(o);
    this.shipBusy = o._id;
    this._admin.update("/order/" + o._id + "/shipping", draft).subscribe({
      next: () => {
        this.shipBusy = "";
        delete this.shipDraft[o._id];
        this.load();
      },
      error: (err) => {
        this.shipBusy = "";
        this.message = err.error?.error || "could not save the shipping";
        this._cdr.detectChanges();
      },
    });
  }

  changeStatus(o: IAdminOrder, event: Event) {
    this.message = "";
    if (
      !confirm(
        "Change the status of this order to " +
          (event.target as HTMLInputElement).value +
          "? This can not be undone and can change the stock.",
      )
    ) {
      this.load();
      return;
    }
    this._admin
      .update("/order/" + o._id + "/status", {
        status: (event.target as HTMLInputElement).value,
      })
      .subscribe({
        next: () => {
          this.load();
        },
        error: (err) => {
          this.message = err.error?.error || "could not change";
          this.load();
          this._cdr.detectChanges();
        },
      });
  }

  answerChange(order: IAdminOrder, request: { _id?: string }, status: string) {
    if (!request._id) {
      return;
    }
    this._admin
      .update("/order/" + order._id + "/change-request/" + request._id, {
        status,
      })
      .subscribe({
        next: () => this.load(),
        error: (err) => {
          this.message = err.error?.error || "could not answer the request";
          this._cdr.detectChanges();
        },
      });
  }
}
