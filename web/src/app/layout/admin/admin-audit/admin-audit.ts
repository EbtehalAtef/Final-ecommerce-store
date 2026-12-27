import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { AdminService } from "../../../core/services/admin-service";
import { Pager } from "../../../shared/pager/pager";
import { IAuditEntry } from "../../../core/models/audit.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, Pager],
  selector: "app-admin-audit",
  templateUrl: "./admin-audit.html",
})
export class AdminAudit implements OnInit {
  message = "";
  rows: IAuditEntry[] = [];
  actions: string[] = [];
  filterAction = "";
  page = 1;
  pages = 1;
  loading = false;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._admin
      .getList<IAuditEntry>(
        "/admin/audit?page=" +
          this.page +
          (this.filterAction ? "&action=" + this.filterAction : ""),
      )
      .subscribe({
        next: (res) => {
          this.rows = res.data;
          this.pages = res.pages ?? 1;
          this.actions = res.actions || [];
          if (this.page > this.pages) {
            this.page = this.pages;
            this.load();
            return;
          }
          this.loading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.rows = [];
          this.loading = false;
          this.message = err.error?.error || "could not load the audit log";
          this._cdr.detectChanges();
        },
      });
  }

  setFilter(event: Event) {
    this.filterAction = (event.target as HTMLSelectElement).value;
    this.rows = [];
    this.page = 1;
    this.load();
  }

  changePage(n: number) {
    this.rows = [];
    this.page = n;
    this.load();
  }

  when(iso: string) {
    return new Date(iso).toLocaleString();
  }
}
