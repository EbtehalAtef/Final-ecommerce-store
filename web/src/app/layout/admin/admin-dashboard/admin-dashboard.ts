import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { AdminService } from "../../../core/services/admin-service";
import { IDashboardData } from "../../../core/models/order.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe],
  selector: "app-admin-dashboard",
  templateUrl: "./admin-dashboard.html",
})
export class AdminDashboard implements OnInit {
  data: IDashboardData | null = null;
  loadError = "";
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loadError = "";
    this._admin.getOne<IDashboardData>("/admin/dashboard").subscribe({
      next: (res) => {
        this.data = res.data;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.data = null;
        this.loadError = err.error?.error || "could not load the dashboard";
        this._cdr.detectChanges();
      },
    });
  }
}
