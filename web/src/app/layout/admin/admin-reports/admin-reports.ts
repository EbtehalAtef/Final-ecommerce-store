import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { DatePipe } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";

interface ISearchRow {
  term: string;
  times: number;
  lastAt: string;
}
interface IRefund {
  _id: string;
  amount: number;
  method: string;
  status: string;
  dueAt: string | null;
  createdAt: string;
}

@Component({
  imports: [TPipe, FormsModule, DatePipe],
  selector: "app-admin-reports",
  templateUrl: "./admin-reports.html",
})
export class AdminReports implements OnInit {
  days = 30;
  terms: ISearchRow[] = [];
  totalSearches = 0;
  refunds: IRefund[] = [];
  message = "";
  searchState: "loading" | "ready" | "failed" = "loading";
  searchError = "";
  refundsState: "loading" | "ready" | "failed" = "loading";
  refundsError = "";
  private _admin = inject(AdminService);
  private _http = inject(HttpClient);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.loadSearches();
    this.loadRefunds();
  }

  loadSearches() {
    this.searchState = "loading";
    this.searchError = "";
    this.terms = [];
    this.totalSearches = 0;
    this._admin
      .getOne<{ days: number; total: number; terms: ISearchRow[] }>(
        "/admin/reports/searches?days=" + this.days,
      )
      .subscribe({
        next: (res) => {
          this.terms = res.data.terms;
          this.totalSearches = res.data.total;
          this.searchState = "ready";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.searchError = err.error?.error || "could not load the searches";
          this.searchState = "failed";
          this._cdr.detectChanges();
        },
      });
  }

  loadRefunds() {
    if (this.refundsState != "ready") {
      this.refundsState = "loading";
    }
    this.refundsError = "";
    this._admin.getList<IRefund>("/refund/overdue").subscribe({
      next: (res) => {
        this.refunds = res.data || [];
        this.refundsState = "ready";
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.refundsError = err.error?.error || "could not load the refunds";
        this.refundsState = "failed";
        this._cdr.detectChanges();
      },
    });
  }

  download(which: "orders" | "products") {
    this._http
      .get(environment.apiURL + "/admin/export/" + which + ".csv", {
        responseType: "blob",
      })
      .subscribe({
        next: (blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = which + ".csv";
          link.click();
          URL.revokeObjectURL(url);
        },
        error: (err) => {
          this.message = err.error?.error || "could not make the file";
          this._cdr.detectChanges();
        },
      });
  }

  daysLate(refund: IRefund) {
    if (!refund.dueAt) {
      return 0;
    }
    return Math.floor(
      (Date.now() - new Date(refund.dueAt).getTime()) / 86400000,
    );
  }
}
