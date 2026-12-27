import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { IAdminHomeSection } from "../../../core/models/home.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-admin-home-sections-list",
  templateUrl: "./admin-home-sections-list.html",
})
export class AdminHomeSectionsList implements OnInit {
  sectionsList: IAdminHomeSection[] = [];
  message = "";
  loading = false;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._admin.getList<IAdminHomeSection>("/home/sections").subscribe({
      next: (res) => {
        this.message = "";
        this.sectionsList = res.data;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.sectionsList = [];
        this.loading = false;
        this.message = err.error?.error || "could not load the home sections";
        this._cdr.detectChanges();
      },
    });
  }
}
