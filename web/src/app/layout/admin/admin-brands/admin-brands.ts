import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";

interface IBrand {
  _id: string;
  name: string;
  slug: string;
  products: number;
}

@Component({
  imports: [TPipe, FormsModule],
  selector: "app-admin-brands",
  templateUrl: "./admin-brands.html",
})
export class AdminBrands implements OnInit {
  brands: IBrand[] = [];
  name = "";
  slug = "";
  message = "";
  saved = "";
  editingId = "";
  editName = "";
  editSlug = "";
  loading = false;
  brandBusy = "";
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._admin.getList<IBrand>("/brand").subscribe({
      next: (res) => {
        this.message = "";
        this.brands = res.data;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.brands = [];
        this.loading = false;
        this.message = err.error?.error || "could not load the brands";
        this._cdr.detectChanges();
      },
    });
  }

  add() {
    if (this.brandBusy) {
      return;
    }
    this.brandBusy = "add";
    this.saved = "";
    const body: { name: string; slug?: string } = { name: this.name.trim() };
    if (this.slug.trim()) {
      body.slug = this.slug.trim();
    }
    this._admin.add<IBrand>("/brand", body).subscribe({
      next: () => {
        this.brandBusy = "";
        this.saved = "Brand added.";
        this.name = "";
        this.slug = "";
        this.load();
      },
      error: (err) => {
        this.brandBusy = "";
        this.message = err.error?.error || "could not add the brand";
        this._cdr.detectChanges();
      },
    });
  }

  startEdit(brand: IBrand) {
    this.saved = "";
    this.message = "";
    this.editingId = brand._id;
    this.editName = brand.name;
    this.editSlug = brand.slug;
    this._cdr.detectChanges();
  }

  cancelEdit() {
    this.editingId = "";
    this._cdr.detectChanges();
  }

  saveEdit(brand: IBrand) {
    if (this.brandBusy) {
      return;
    }
    this.brandBusy = brand._id;
    this.message = "";
    this.saved = "";
    this._admin
      .update<IBrand>("/brand/" + brand._id, {
        name: this.editName.trim(),
        slug: this.editSlug.trim(),
      })
      .subscribe({
        next: () => {
          this.brandBusy = "";
          this.editingId = "";
          this.saved = "Brand saved.";
          this.load();
        },
        error: (err) => {
          this.brandBusy = "";
          this.message = err.error?.error || "could not save the brand";
          this._cdr.detectChanges();
        },
      });
  }

  remove(brand: IBrand) {
    if (this.brandBusy || brand.products > 0) {
      return;
    }
    if (
      !confirm(
        'Delete the brand "' +
          brand.name +
          '"? A brand can only be deleted after its products are moved to another brand. If any product still uses it, the delete is refused.',
      )
    ) {
      return;
    }
    this._admin.remove<IBrand>("/brand/" + brand._id).subscribe({
      next: () => {
        this.brandBusy = "";
        this.saved = "Brand deleted.";
        this.load();
      },
      error: (err) => {
        this.brandBusy = "";
        this.message = err.error?.error || "could not delete the brand";
        this._cdr.detectChanges();
      },
    });
  }
}
