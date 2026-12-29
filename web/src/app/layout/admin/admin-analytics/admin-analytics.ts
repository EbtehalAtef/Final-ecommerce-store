import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, FormsModule],
  selector: "app-admin-analytics",
  templateUrl: "./admin-analytics.html",
})
export class AdminAnalytics implements OnInit {
  loadError = "";
  loading = true;
  summary = {
    today: 0,
    last7: 0,
    last30: 0,
    topPages: [] as { path: string; views: number }[],
  };
  tracking = { measurementId: "", searchConsoleCode: "" };
  saving = false;
  saved = "";
  problem = "";
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
    this.loadTracking();
  }

  load() {
    this.loadError = "";
    this.loading = true;
    this._admin
      .getOne<{
        today: number;
        last7: number;
        last30: number;
        topPages: { path: string; views: number }[];
      }>("/analytics/summary?days=30")
      .subscribe({
        next: (res) => {
          this.summary = res.data;
          this.loading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.loading = false;
          this.loadError = err.error?.error || "could not load the visits";
          this._cdr.detectChanges();
        },
      });
  }

  loadTracking() {
    this._admin
      .getOne<{ measurementId: string; searchConsoleCode: string }>(
        "/analytics/tracking",
      )
      .subscribe({
        next: (res) => {
          this.tracking = res.data;
          this._cdr.detectChanges();
        },
        error: () => {
          this.tracking = { measurementId: "", searchConsoleCode: "" };
        },
      });
  }

  saveTracking() {
    if (this.saving) {
      return;
    }
    this.saving = true;
    this.saved = "";
    this.problem = "";
    this._admin
      .update<{ measurementId: string; searchConsoleCode: string }>(
        "/analytics/tracking",
        {
          measurementId: this.tracking.measurementId,
          searchConsoleCode: this.tracking.searchConsoleCode,
        },
      )
      .subscribe({
        next: (res) => {
          this.saving = false;
          this.tracking = res.data;
          this.saved = "The tracking codes are saved.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.saving = false;
          this.problem = err.error?.error || "could not save the codes";
          this._cdr.detectChanges();
        },
      });
  }
}
