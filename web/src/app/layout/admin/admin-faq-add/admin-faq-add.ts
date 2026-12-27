import { ChangeDetectorRef, Component, inject } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { AdminForm } from "../../../shared/admin-form/admin-form";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-faq-add",
  templateUrl: "./admin-faq-add.html",
})
export class AdminFaqAdd {
  message = "";
  saving = false;
  faqForm = new FormGroup({
    question: new FormControl(""),
    answer: new FormControl(""),
    order: new FormControl(0),
  });
  private _admin = inject(AdminService);
  private _router = inject(Router);
  private _cdr = inject(ChangeDetectorRef);

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    this.saving = true;
    this._admin.add("/faq", this.faqForm.value).subscribe({
      next: () => {
        this.saving = false;
        this._router.navigate(["/admin/faq"]);
      },
      error: (err) => {
        this.saving = false;
        this.message = err.error?.error || "could not add";
        this._cdr.detectChanges();
      },
    });
  }
}
