import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { ContentService } from "../../../core/services/content-service";
import { ISocial } from "../../../core/models/content.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-admin-social-list",
  templateUrl: "./admin-social-list.html",
})
export class AdminSocialList implements OnInit {
  socialsList: ISocial[] = [];
  message = "";
  private _admin = inject(AdminService);
  private _content = inject(ContentService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this._admin.getList<ISocial>("/social").subscribe({
      next: (res) => {
        this.message = "";
        this.socialsList = res.data;
        this._content.refreshSocials();
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the social links";
        this._cdr.detectChanges();
      },
    });
  }
}
