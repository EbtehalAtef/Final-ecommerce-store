import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { ISalesReport } from "../../../core/models/report.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule],
  selector: "app-admin-report",
  templateUrl: "./admin-report.html",
})
export class AdminReport implements OnInit {
  report: ISalesReport | null = null;
  error = "";
  loading = false;
  fromProblem = "";
  toProblem = "";
  reportForm = new FormGroup({
    from: new FormControl(""),
    to: new FormControl(""),
  });
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {}

  clearProblems() {
    this.fromProblem = "";
    this.toProblem = "";
  }

  checkDates() {
    const v = this.reportForm.value;
    this.fromProblem = v.from ? "" : "Choose the first day";
    this.toProblem = v.to ? "" : "Choose the last day";
    if (!this.fromProblem && !this.toProblem && String(v.from) > String(v.to)) {
      this.toProblem =
        "The last day has to be the same as the first day or after it";
    }
    return !this.fromProblem && !this.toProblem;
  }

  load() {
    if (this.loading) {
      return;
    }
    this.error = "";
    if (!this.checkDates()) {
      this._cdr.detectChanges();
      return;
    }
    const v = this.reportForm.value;
    this.loading = true;
    this._admin
      .getOne<ISalesReport>(
        "/admin/reports/sales?from=" + v.from + "&to=" + v.to,
      )
      .subscribe({
        next: (res) => {
          this.loading = false;
          this.report = res.data;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.loading = false;
          this.report = null;
          this.error = err.error?.error || "could not load";
          this._cdr.detectChanges();
        },
      });
  }
}
