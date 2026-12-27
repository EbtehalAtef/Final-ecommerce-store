import { ChangeDetectorRef, Component, inject } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { AdminForm } from "../../../shared/admin-form/admin-form";
import { ContentService } from "../../../core/services/content-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-social-add",
  templateUrl: "./admin-social-add.html",
})
export class AdminSocialAdd {
  message = "";
  saving = false;
  socialForm = new FormGroup({
    name: new FormControl(""),
    url: new FormControl(""),
  });
  private _admin = inject(AdminService);
  private _content = inject(ContentService);
  private _router = inject(Router);
  private _cdr = inject(ChangeDetectorRef);

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    this.saving = true;
    this._admin.add("/social", this.socialForm.value).subscribe({
      next: () => {
        this.saving = false;
        this._content.refreshSocials();
        this._router.navigate(["/admin/social"]);
      },
      error: (err) => {
        this.saving = false;
        this.message = err.error?.error || "could not add";
        this._cdr.detectChanges();
      },
    });
  }
}
