import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { Pager } from "../../../shared/pager/pager";
import { AdminService } from "../../../core/services/admin-service";
import { ITestimonial } from "../../../core/models/content.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, Pager],
  selector: "app-admin-reviews",
  templateUrl: "./admin-reviews.html",
})
export class AdminReviews implements OnInit {
  message = "";
  loadError = "";
  reviewsList: ITestimonial[] = [];
  page = 1;
  pages = 1;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loadError = "";
    this._admin
      .getList<ITestimonial>("/testimonial/all?page=" + this.page)
      .subscribe({
        next: (res) => {
          this.reviewsList = res.data;
          this.pages = res.pages ?? 1;
          if (this.page > this.pages) {
            this.page = this.pages;
            this.load();
            return;
          }
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.reviewsList = [];
          this.loadError = err.error?.error || "could not load the reviews";
          this._cdr.detectChanges();
        },
      });
  }

  setStatus(r: ITestimonial, status: string) {
    this._admin
      .update("/testimonial/" + r._id + "/status", { status })
      .subscribe({
        next: () => {
          this.message = "";
          this.load();
        },
        error: (err) => {
          this.message = err.error?.error || "could not complete the action";
          this._cdr.detectChanges();
        },
      });
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }
}
