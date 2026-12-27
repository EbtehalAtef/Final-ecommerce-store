import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Pager } from "../../../shared/pager/pager";
import { AdminService } from "../../../core/services/admin-service";
import { IMessage } from "../../../core/models/message.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, Pager, RouterLink],
  selector: "app-admin-messages-list",
  templateUrl: "./admin-messages-list.html",
})
export class AdminMessagesList implements OnInit {
  message = "";
  messagesList: IMessage[] = [];
  page = 1;
  pages = 1;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this._admin.getList<IMessage>("/contact?page=" + this.page).subscribe({
      next: (res) => {
        this.message = "";
        this.messagesList = res.data;
        this.pages = res.pages ?? 1;
        if (this.page > this.pages) {
          this.page = this.pages;
          this.load();
          return;
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the messages";
        this._cdr.detectChanges();
      },
    });
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }
}
