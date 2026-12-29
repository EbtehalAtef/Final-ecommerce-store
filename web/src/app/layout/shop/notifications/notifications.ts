import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { Router, RouterLink } from "@angular/router";
import { INotification } from "../../../core/models/content.model";
import { AuthService } from "../../../core/services/auth-service";
import { NotificationService } from "../../../core/services/notification-service";
import { Pager } from "../../../shared/pager/pager";
import { TPipe } from "../../../core/i18n/t.pipe";
import { BrowserNotifications } from "../../../core/browser-notifications";

@Component({
  imports: [TPipe, RouterLink, Pager],
  selector: "app-notifications",
  templateUrl: "./notifications.html",
})
export class Notifications implements OnInit {
  list: INotification[] = [];
  page = 1;
  pages = 1;
  listState: "loading" | "ready" | "failed" = "loading";
  message = "";
  auth = inject(AuthService);
  private _service = inject(NotificationService);
  private _router = inject(Router);
  private _cdr = inject(ChangeDetectorRef);
  private _browser = inject(BrowserNotifications);
  browserNotes: NotificationPermission | "unsupported" = "default";

  ngOnInit(): void {
    this.browserNotes = this._browser.permission();
    this.load();
  }

  askBrowserNotes() {
    this._browser.ask().then((answer) => {
      this.browserNotes = answer;
      if (answer === "granted") {
        this._browser.start();
        this._browser.check();
      }
      this._cdr.detectChanges();
    });
  }

  load() {
    if (!this.auth.isLoggedIn) {
      return;
    }
    if (this.listState != "ready") {
      this.listState = "loading";
    }
    this.message = "";
    this._service.getList(this.page).subscribe({
      next: (res) => {
        this.list = res.data;
        this.pages = res.pages ?? 1;
        this.listState = "ready";
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.list = [];
        this.message = err.error?.error || "could not load your notifications";
        this.listState = "failed";
        this._cdr.detectChanges();
      },
    });
  }

  when(iso: string) {
    return new Date(iso).toLocaleString();
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }

  open(n: INotification) {
    this.message = "";
    this._service.markRead(n._id).subscribe({
      next: () => {
        n.isRead = true;
        this._service.refresh();
        if (n.link) {
          this._router.navigateByUrl(n.link);
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message =
          err.error?.error || "could not mark this notification as read";
        this._cdr.detectChanges();
      },
    });
  }

  readAll() {
    this.message = "";
    this._service.markAllRead().subscribe({
      next: () => {
        this.list.forEach((n) => (n.isRead = true));
        this._service.refresh();
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message =
          err.error?.error || "could not mark all the notifications as read";
        this._cdr.detectChanges();
      },
    });
  }
}
