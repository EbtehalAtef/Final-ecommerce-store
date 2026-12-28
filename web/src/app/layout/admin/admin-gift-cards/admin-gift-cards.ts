import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { Pager } from "../../../shared/pager/pager";
import { cairoDate } from "../../../core/date";

interface IGiftCard {
  _id: string;
  code: string;
  amount: number;
  balance: number;
  isActive: boolean;
  expiresAt?: string | null;
  note: string;
  createdAt: string;
}

@Component({
  imports: [TPipe, FormsModule, Pager],
  selector: "app-admin-gift-cards",
  templateUrl: "./admin-gift-cards.html",
})
export class AdminGiftCards implements OnInit {
  cards: IGiftCard[] = [];
  amount: number | null = 100;
  note = "";
  expiresAt = "";
  busy = false;
  message = "";
  okMessage = "";
  page = 1;
  pages = 1;
  loading = true;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._admin.getList<IGiftCard>("/giftcard?page=" + this.page).subscribe({
      next: (res) => {
        this.cards = res.data;
        this.pages = res.pages ?? 1;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the gift cards";
        this.loading = false;
        this._cdr.detectChanges();
      },
    });
  }

  create() {
    if (this.busy) {
      return;
    }
    const value = Number(this.amount);
    if (!Number.isFinite(value) || value < 1) {
      this.message = "Write the amount first.";
      this._cdr.detectChanges();
      return;
    }
    this.busy = true;
    this.message = "";
    this.okMessage = "";
    this._admin
      .add<IGiftCard>("/giftcard", {
        amount: value,
        note: this.note,
        expiresAt: this.expiresAt || undefined,
      })
      .subscribe({
        next: (res) => {
          this.busy = false;
          this.okMessage = "Card created: " + res.data.code;
          this.note = "";
          this.load();
        },
        error: (err) => {
          this.busy = false;
          this.message = err.error?.error || "could not create the card";
          this._cdr.detectChanges();
        },
      });
  }

  toggle(card: IGiftCard) {
    this._admin
      .update("/giftcard/" + card._id, { isActive: !card.isActive })
      .subscribe({
        next: () => this.load(),
        error: (err) => {
          this.message = err.error?.error || "could not change the card";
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
