import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { Pager } from "../../../shared/pager/pager";
import { cairoDate } from "../../../core/date";

interface ICampaign {
  _id: string;
  subject: string;
  body: string;
  status: string;
  audience: number;
  sentCount: number;
  failedCount: number;
  sentAt?: string | null;
  createdAt: string;
}

@Component({
  imports: [TPipe, FormsModule, Pager],
  selector: "app-admin-newsletter",
  templateUrl: "./admin-newsletter.html",
})
export class AdminNewsletter implements OnInit {
  campaigns: ICampaign[] = [];
  audience = 0;
  subject = "";
  body = "";
  busy = false;
  message = "";
  okMessage = "";
  loading = true;
  page = 1;
  pages = 1;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._admin.getList<ICampaign>("/newsletter?page=" + this.page).subscribe({
      next: (res) => {
        this.campaigns = res.data;
        this.pages = res.pages ?? 1;
        this.audience = (res as unknown as { audience: number }).audience ?? 0;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the campaigns";
        this.loading = false;
        this._cdr.detectChanges();
      },
    });
  }

  save() {
    if (this.busy) {
      return;
    }
    if (!this.subject.trim() || !this.body.trim()) {
      this.message = "Write the subject and the message first.";
      this._cdr.detectChanges();
      return;
    }
    this.busy = true;
    this.message = "";
    this.okMessage = "";
    this._admin
      .add<ICampaign>("/newsletter", {
        subject: this.subject,
        body: this.body,
      })
      .subscribe({
        next: () => {
          this.busy = false;
          this.subject = "";
          this.body = "";
          this.okMessage = "Saved as a draft. Send it when you are ready.";
          this.load();
        },
        error: (err) => {
          this.busy = false;
          this.message = err.error?.error || "could not save the draft";
          this._cdr.detectChanges();
        },
      });
  }

  send(campaign: ICampaign) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        'Send "' + campaign.subject + '" to ' + this.audience + " people?",
      )
    ) {
      return;
    }
    this.message = "";
    this.okMessage = "";
    this._admin
      .add<ICampaign>("/newsletter/" + campaign._id + "/send", {})
      .subscribe({
        next: () => {
          this.okMessage = "Sending now. The counters below catch up.";
          this.load();
        },
        error: (err) => {
          this.message = err.error?.error || "could not send it";
          this._cdr.detectChanges();
        },
      });
  }

  remove(campaign: ICampaign) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Delete this draft?")
    ) {
      return;
    }
    this._admin.remove("/newsletter/" + campaign._id).subscribe({
      next: () => this.load(),
      error: (err) => {
        this.message = err.error?.error || "could not delete it";
        this._cdr.detectChanges();
      },
    });
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }

  date(value?: string | null) {
    return value ? cairoDate(value) : "";
  }
}
