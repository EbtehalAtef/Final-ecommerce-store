import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { IFaq } from "../../../core/models/content.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-admin-faq-list",
  templateUrl: "./admin-faq-list.html",
})
export class AdminFaqList implements OnInit {
  faqsList: IFaq[] = [];
  message = "";
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this._admin.getList<IFaq>("/faq").subscribe({
      next: (res) => {
        this.message = "";
        this.faqsList = res.data;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the questions";
        this._cdr.detectChanges();
      },
    });
  }
}
