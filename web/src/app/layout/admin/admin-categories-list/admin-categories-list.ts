import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { ICategory } from "../../../core/models/category.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-admin-categories-list",
  templateUrl: "./admin-categories-list.html",
})
export class AdminCategoriesList implements OnInit {
  categoriesList: ICategory[] = [];
  message = "";
  loading = false;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._admin.getList<ICategory>("/category").subscribe({
      next: (res) => {
        this.message = "";
        this.categoriesList = res.data;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.categoriesList = [];
        this.loading = false;
        this.message = err.error?.error || "could not load the categories";
        this._cdr.detectChanges();
      },
    });
  }

  parentName(c: ICategory) {
    if (!c.parent) {
      return "Main";
    }
    const parent = this.categoriesList.find((item) => item._id == c.parent);
    return parent ? "Sub category of " + parent.name : "Sub category";
  }
}
