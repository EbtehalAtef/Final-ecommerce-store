import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { AdminForm } from "../../../shared/admin-form/admin-form";
import { ICategory } from "../../../core/models/category.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-categories-add",
  templateUrl: "./admin-categories-add.html",
})
export class AdminCategoriesAdd implements OnInit {
  categoriesList: ICategory[] = [];
  message = "";
  saving = false;
  categoryForm = new FormGroup({
    name: new FormControl(""),
    slug: new FormControl(""),
    parent: new FormControl(""),
    isVisible: new FormControl("true"),
  });
  private _admin = inject(AdminService);
  private _router = inject(Router);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this._admin.getList<ICategory>("/category").subscribe({
      next: (res) => {
        this.categoriesList = res.data;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.categoriesList = [];
        this.message =
          err.error?.error ||
          "could not load the categories, so the list is empty. Reload the page to try again.";
        this._cdr.detectChanges();
      },
    });
  }

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    const v = this.categoryForm.value;
    this.saving = true;
    this._admin
      .add("/category", {
        name: v.name,
        slug: v.slug,
        parent: v.parent || null,
        isVisible: v.isVisible == "true",
      })
      .subscribe({
        next: () => {
          this.saving = false;
          this._router.navigate(["/admin/categories"]);
        },
        error: (err) => {
          this.saving = false;
          this.message = err.error?.error || "could not add";
          this._cdr.detectChanges();
        },
      });
  }
}
