import { ChangeDetectorRef, Component, inject } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { AdminForm } from "../../../shared/admin-form/admin-form";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-home-sections-add",
  templateUrl: "./admin-home-sections-add.html",
})
export class AdminHomeSectionsAdd {
  message = "";
  saving = false;
  sectionForm = new FormGroup({
    title: new FormControl(""),
    slug: new FormControl(""),
    sortOrder: new FormControl("0"),
    isVisible: new FormControl("true"),
    season: new FormControl("all"),
  });
  private _admin = inject(AdminService);
  private _router = inject(Router);
  private _cdr = inject(ChangeDetectorRef);

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    const v = this.sectionForm.value;
    this.saving = true;
    this._admin
      .add("/home/sections", {
        title: v.title,
        slug: v.slug,
        sortOrder: v.sortOrder,
        isVisible: v.isVisible == "true",
        season: v.season,
        products: [],
      })
      .subscribe({
        next: () => {
          this.saving = false;
          this._router.navigate(["/admin/home-sections"]);
        },
        error: (err) => {
          this.saving = false;
          this.message = err.error?.error || "could not add";
          this._cdr.detectChanges();
        },
      });
  }
}
