import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { Pager } from "../../../shared/pager/pager";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { cairoDate } from "../../../core/date";

interface IOrderFeedbackRow {
  _id: string;
  order: string;
  code: string;
  rating: number;
  deliveryRating: number;
  comment: string;
  customerName: string;
  guestEmail: string;
  createdAt: string;
}

@Component({
  imports: [TPipe, Pager],
  selector: "app-admin-order-feedback",
  templateUrl: "./admin-order-feedback.html",
})
export class AdminOrderFeedback implements OnInit {
  message = "";
  loadError = "";
  rows: IOrderFeedbackRow[] = [];
  page = 1;
  pages = 1;
  summary = { count: 0, averageRating: 0, averageDelivery: 0, fiveStars: 0 };
  cairoDate = cairoDate;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loadError = "";
    this._admin
      .getList<IOrderFeedbackRow>("/order/feedback/all?page=" + this.page)
      .subscribe({
        next: (res) => {
          this.rows = res.data || [];
          this.pages = res.pages || 1;
          const summary = (
            res as unknown as {
              summary?: {
                count: number;
                averageRating: number;
                averageDelivery: number;
                fiveStars: number;
              };
            }
          ).summary;
          this.summary = summary || {
            count: 0,
            averageRating: 0,
            averageDelivery: 0,
            fiveStars: 0,
          };
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.loadError =
            err.error?.error || "could not load the order feedback";
          this._cdr.detectChanges();
        },
      });
  }

  changePage(page: number) {
    this.page = page;
    this.load();
  }

  who(row: IOrderFeedbackRow) {
    return row.customerName || row.guestEmail || "Guest";
  }
}
