import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule],
  selector: "app-admin-tax",
  templateUrl: "./admin-tax.html",
})
export class AdminTax implements OnInit {
  current: number | null = 0;
  message = "";
  loadError = "";
  ok = "";
  saving = false;
  taxForm = new FormGroup({ taxRate: new FormControl("") });
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loadError = "";
    this._admin.getOne<{ taxRate: number | null }>("/setting/tax").subscribe({
      next: (res) => {
        this.current = res.data.taxRate;
        this.taxForm.patchValue({ taxRate: String(res.data.taxRate) });
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loadError = err.error?.error || "could not load the tax rate";
        this._cdr.detectChanges();
      },
    });
  }

  get problem() {
    const raw = this.taxForm.value.taxRate;
    const typed = String(raw === null || raw === undefined ? "" : raw).trim();
    if (typed === "") {
      return "";
    }
    const rate = Number(typed);
    if (!isFinite(rate)) {
      return "Write the tax rate as a number";
    }
    if (rate < 0 || rate > 100) {
      return "The tax rate has to be from 0 to 100";
    }
    return "";
  }

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    this.ok = "";
    if (this.problem) {
      this.message = this.problem;
      this._cdr.detectChanges();
      return;
    }
    const rate = Number(this.taxForm.value.taxRate);
    this.saving = true;
    this._admin
      .update<{ taxRate: number | null }>("/setting/tax", {
        taxRate: this.taxForm.value.taxRate === "" ? null : rate,
      })
      .subscribe({
        next: (res) => {
          this.saving = false;
          this.current = res.data.taxRate;
          this.ok = "Saved";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.saving = false;
          this.message = err.error?.error || "could not save";
          this._cdr.detectChanges();
        },
      });
  }
}
