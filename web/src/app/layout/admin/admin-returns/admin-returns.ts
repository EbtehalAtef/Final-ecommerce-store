import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { AdminService } from "../../../core/services/admin-service";
import { Pager } from "../../../shared/pager/pager";
import { cairoDate } from "../../../core/date";
import { IAdminReturn } from "../../../core/models/return.model";
import { IAdminRefund } from "../../../core/models/return.model";
import { IReturnItem } from "../../../core/models/return.model";
import { IReturnDecision } from "../../../core/models/return.model";
import { IRefundPayment } from "../../../core/models/return.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, Pager],
  selector: "app-admin-returns",
  templateUrl: "./admin-returns.html",
})
export class AdminReturns implements OnInit {
  returnsList: IAdminReturn[] = [];
  refundsList: IAdminRefund[] = [];
  page = 1;
  pages = 1;
  refundPage = 1;
  refundPages = 1;
  statusFilter = "";
  message = "";
  ok = "";
  loadError = "";
  refundsError = "";
  busyReturn = "";
  returnsLoading = false;
  refundsLoading = false;
  busyRefund = "";
  methods = ["Cash", "Bank Transfer", "Vodafone Cash", "InstaPay", "Other"];
  damagedText: { [key: string]: string } = {};
  statuses = ["Requested", "Approved", "Rejected", "Received"];
  cairoDate = cairoDate;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
    this.loadRefunds();
  }

  load() {
    const query =
      "/return?page=" +
      this.page +
      (this.statusFilter ? "&status=" + this.statusFilter : "");
    this.loadError = "";
    this.returnsLoading = true;
    this._admin.getList<IAdminReturn>(query).subscribe({
      next: (res) => {
        this.returnsList = res.data;
        this.pages = res.pages ?? 1;
        this.returnsLoading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.returnsList = [];
        this.returnsLoading = false;
        this.loadError =
          "The return requests could not be loaded: " +
          (err.error?.error || "the server did not answer");
        this._cdr.detectChanges();
      },
    });
  }

  loadRefunds() {
    this.refundsError = "";
    this.refundsLoading = true;
    this._admin
      .getList<IAdminRefund>("/refund?page=" + this.refundPage)
      .subscribe({
        next: (res) => {
          this.refundsList = res.data;
          this.refundPages = res.pages ?? 1;
          this.refundsLoading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.refundsList = [];
          this.refundsLoading = false;
          this.refundsError =
            "The refunds could not be loaded: " +
            (err.error?.error || "the server did not answer");
          this._cdr.detectChanges();
        },
      });
  }

  changePage(n: number) {
    this.returnsList = [];
    this.page = n;
    this.load();
  }
  changeRefundPage(n: number) {
    this.refundsList = [];
    this.refundPage = n;
    this.loadRefunds();
  }

  filter(event: Event) {
    this.statusFilter = (event.target as HTMLInputElement).value;
    this.returnsList = [];
    this.page = 1;
    this.load();
  }

  pickupDate: Record<string, string> = {};
  pickupWindow: Record<string, string> = {};
  pickupBusy = "";

  setPickupDate(r: IAdminReturn, event: Event) {
    this.pickupDate[r._id] = (event.target as HTMLInputElement).value;
  }

  setPickupWindow(r: IAdminReturn, event: Event) {
    this.pickupWindow[r._id] = (event.target as HTMLInputElement).value;
  }

  savePickup(r: IAdminReturn) {
    if (this.pickupBusy) {
      return;
    }
    const date = String(this.pickupDate[r._id] || "").trim();
    if (!date) {
      this.message = "Choose the day of the pickup first.";
      this._cdr.detectChanges();
      return;
    }
    this.pickupBusy = r._id;
    this.message = "";
    this._admin
      .update("/return/" + r._id + "/pickup", {
        date,
        window: String(this.pickupWindow[r._id] || ""),
        note: "",
      })
      .subscribe({
        next: () => {
          this.pickupBusy = "";
          this.load();
        },
        error: (err) => {
          this.pickupBusy = "";
          this.message = err.error?.error || "could not save the pickup day";
          this._cdr.detectChanges();
        },
      });
  }

  decide(r: IAdminReturn, status: string) {
    if (this.busyReturn) {
      return;
    }
    this.message = "";
    this.ok = "";
    if (status == "Received") {
      const problem = this.damagedProblem(r);
      if (problem) {
        this.message = problem;
        this._cdr.detectChanges();
        return;
      }
    }
    this.busyReturn = r._id;
    const body: IReturnDecision = { status };
    if (status == "Received") {
      body.refundMethod = r.refundMethod || "Cash";
      body.damaged = this.damagedMapOf(r);
    }
    if (r.adminNote && String(r.adminNote).trim()) {
      body.adminNote = String(r.adminNote).trim();
    }
    this._admin.update("/return/" + r._id + "/status", body).subscribe({
      next: () => {
        this.busyReturn = "";
        this.ok =
          status == "Received"
            ? "Received: the stock is back and a refund is waiting"
            : "Saved";
        this.load();
        this.loadRefunds();
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.busyReturn = "";
        this.message = err.error?.error || "could not save";
        this._cdr.detectChanges();
      },
    });
  }

  setNote(r: IAdminReturn, event: Event) {
    r.adminNote = (event.target as HTMLInputElement).value;
  }

  setReference(f: IAdminRefund, event: Event) {
    f.reference = (event.target as HTMLInputElement).value;
  }

  chooseMethod(r: IAdminReturn, event: Event) {
    r.refundMethod = (event.target as HTMLInputElement).value;
  }

  damagedKey(r: IAdminReturn, item: IReturnItem) {
    return r._id + ":" + item.productId;
  }

  damagedValue(r: IAdminReturn, item: IReturnItem) {
    const typed = this.damagedText[this.damagedKey(r, item)];
    return typed === undefined ? "0" : typed;
  }

  setDamaged(r: IAdminReturn, item: IReturnItem, event: Event) {
    this.damagedText[this.damagedKey(r, item)] = String(
      (event.target as HTMLInputElement).value,
    );
    this._cdr.detectChanges();
  }

  damagedProblem(r: IAdminReturn) {
    for (const item of r.items) {
      const typed = String(this.damagedValue(r, item)).trim();
      const n = Number(typed);
      if (typed === "" || !Number.isInteger(n) || n < 0 || n > item.quantity) {
        return (
          "The broken pieces of " +
          item.name +
          " have to be a whole number from 0 to " +
          item.quantity
        );
      }
    }
    return "";
  }

  damagedMapOf(r: IAdminReturn) {
    const map: { [key: string]: number } = {};
    for (const item of r.items) {
      map[item.productId] = Number(String(this.damagedValue(r, item)).trim());
    }
    return map;
  }

  setMethod(f: IAdminRefund, event: Event) {
    f.chosenMethod = (event.target as HTMLInputElement).value;
  }

  pay(f: IAdminRefund) {
    if (this.busyRefund) {
      return;
    }
    this.busyRefund = f._id;
    this.message = "";
    this.ok = "";
    const body: IRefundPayment = {
      status: "Paid",
      method: f.chosenMethod || f.method,
    };
    if (f.reference && String(f.reference).trim()) {
      body.reference = String(f.reference).trim();
    }
    this._admin.update("/refund/" + f._id, body).subscribe({
      next: () => {
        this.busyRefund = "";
        this.ok = "The refund is marked paid";
        this.loadRefunds();
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.busyRefund = "";
        this.message = err.error?.error || "could not save";
        this._cdr.detectChanges();
      },
    });
  }
}
