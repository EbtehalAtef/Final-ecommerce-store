import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { Router, RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { AdminForm } from "../../../shared/admin-form/admin-form";
import { ICategory } from "../../../core/models/category.model";
import { TPipe } from "../../../core/i18n/t.pipe";
import {
  IVariantRow,
  VariantEditor,
} from "../../../shared/variant-editor/variant-editor";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink, VariantEditor],
  selector: "app-admin-products-add",
  templateUrl: "./admin-products-add.html",
})
export class AdminProductsAdd implements OnInit {
  categoriesList: ICategory[] = [];
  file: File | null = null;
  variantRows: IVariantRow[] = [];
  message = "";
  saving = false;
  productForm = new FormGroup({
    name: new FormControl(""),
    slug: new FormControl(""),
    desc: new FormControl(""),
    price: new FormControl(""),
    compareAtPrice: new FormControl(""),
    sku: new FormControl(""),
    costPrice: new FormControl(""),
    images: new FormControl(""),
    brand: new FormControl(""),
    weight: new FormControl(0),
    stock: new FormControl(""),
    season: new FormControl("Summer"),
    attributes: new FormControl(""),
    category: new FormControl(""),
    isAvailable: new FormControl("true"),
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

  chooseFile(event: Event) {
    const input = event.target as HTMLInputElement;
    this.file = input.files && input.files.length > 0 ? input.files[0] : null;
  }

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    const v = this.productForm.value as Record<string, string | number | null>;
    const form = new FormData();
    for (const key of Object.keys(v)) {
      if (key === "season") {
        continue;
      }
      if (key === "attributes") {
        const list = String(v["attributes"] || "")
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line !== "")
          .map((line) => {
            const at = line.indexOf(":");
            return at > 0
              ? {
                  name: line.slice(0, at).trim(),
                  value: line.slice(at + 1).trim(),
                }
              : null;
          })
          .filter((row) => row && row.name && row.value);
        if (list.length > 0) {
          form.append("attributes", JSON.stringify(list));
        }
        continue;
      }
      if (v[key] !== null && v[key] !== undefined) {
        form.append(key, String(v[key]));
      }
    }
    if (
      v["season"] !== null &&
      v["season"] !== undefined &&
      v["season"] !== "All"
    ) {
      form.append("season", String(v["season"]));
    }
    const rows = this.variantRows
      .filter((row) => row.size.trim() || row.color.trim())
      .map((row) => ({
        size: row.size.trim(),
        color: row.color.trim(),
        sku: row.sku.trim(),
        stock: row.stock === "" ? 0 : Number(row.stock),
      }));
    if (rows.length > 0) {
      form.append("variants", JSON.stringify(rows));
      form.delete("stock");
      form.append("stock", "0");
    }
    if (this.file) {
      form.append("img", this.file);
    }
    this.saving = true;
    this._admin.add("/product", form).subscribe({
      next: () => {
        this.saving = false;
        this._router.navigate(["/admin/products"]);
      },
      error: (err) => {
        this.saving = false;
        this.message = err.error?.error || "could not save";
        this._cdr.detectChanges();
      },
    });
  }
}
