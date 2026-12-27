import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe],
  selector: "app-admin-season",
  templateUrl: "./admin-season.html",
})
export class AdminSeason implements OnInit {
  season: string | null = null;
  message = "";
  loadError = "";
  loaded = false;
  busy = "";
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loadError = "";
    this._admin.getOne<{ season: string | null }>("/setting/season").subscribe({
      next: (res) => {
        this.season = res.data.season;
        this.loaded = true;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loaded = false;
        this.loadError = err.error?.error || "could not load the season";
        this._cdr.detectChanges();
      },
    });
  }

  choose(season: string) {
    if (this.busy || !this.loaded) {
      return;
    }
    this.busy = season;
    this.message = "";
    this._admin.update("/setting/season", { season }).subscribe({
      next: () => {
        this.busy = "";
        this.season = season == "All" ? null : season;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.busy = "";
        this.message = err.error?.error || "could not change the season";
        this._cdr.detectChanges();
      },
    });
  }
}
