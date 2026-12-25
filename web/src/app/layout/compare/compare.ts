import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { environment } from "../../../environments/environment";
import { ProductAPIService } from "../../core/services/product-apiservice";
import { IProduct } from "../../core/models/product.model";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-compare",
  templateUrl: "./compare.html",
})
export class Compare implements OnInit {
  products: IProduct[] = [];
  loading = true;
  message = "";
  staticURL = environment.filesURL;
  specs: string[] = [];
  private _productService = inject(ProductAPIService);
  private _cdr = inject(ChangeDetectorRef);

  private readPicked() {
    let raw: unknown = null;
    try {
      raw = JSON.parse(localStorage.getItem("compareList") || "[]");
    } catch {
      raw = null;
    }
    if (!Array.isArray(raw)) {
      try {
        localStorage.removeItem("compareList");
      } catch {}
      return [];
    }
    const clean: { id: string; slug: string; name?: string }[] = [];
    let changed = false;
    for (const row of raw) {
      if (clean.length >= 4) {
        changed = true;
        break;
      }
      if (!row || typeof row !== "object") {
        changed = true;
        continue;
      }
      const item = row as { id?: unknown; slug?: unknown; name?: unknown };
      const id = typeof item.id === "string" ? item.id.trim() : "";
      const slug = typeof item.slug === "string" ? item.slug.trim() : "";
      if (!id || !slug) {
        changed = true;
        continue;
      }
      if (clean.some((c) => c.id === id)) {
        changed = true;
        continue;
      }
      clean.push({
        id,
        slug,
        name: typeof item.name === "string" ? item.name : undefined,
      });
    }
    if (changed) {
      try {
        localStorage.setItem("compareList", JSON.stringify(clean));
      } catch {}
    }
    return clean;
  }

  ngOnInit(): void {
    const picked = this.readPicked();
    if (picked.length === 0) {
      this.loading = false;
      return;
    }
    let left = picked.length;
    const gone: string[] = [];
    for (const row of picked) {
      this._productService.getProductBySlug(row.slug).subscribe({
        next: (res) => {
          this.products = [...this.products, res.data];
          this.readSpecs();
          left = left - 1;
          if (left === 0) {
            this.loading = false;
          }
          this._cdr.detectChanges();
        },
        error: () => {
          gone.push(row.name || row.slug);
          left = left - 1;
          if (left === 0) {
            this.finish(gone);
          }
          this._cdr.detectChanges();
        },
      });
    }
  }

  finish(gone: string[]) {
    this.loading = false;
    if (gone.length > 0) {
      this.message =
        gone.join(", ") +
        (gone.length === 1
          ? " is no longer available"
          : " are no longer available") +
        " and was taken out of the comparison.";
      try {
        const kept = this.products.map((p) => ({ id: p._id, slug: p.slug }));
        localStorage.setItem("compareList", JSON.stringify(kept));
      } catch {}
    }
    this._cdr.detectChanges();
  }

  readSpecs() {
    const names: string[] = [];
    for (const product of this.products) {
      for (const spec of product.attributes || []) {
        if (!names.includes(spec.name)) {
          names.push(spec.name);
        }
      }
    }
    this.specs = names;
  }

  valueOf(product: IProduct, name: string) {
    const found = (product.attributes || []).find((a) => a.name === name);
    return found ? found.value : "-";
  }

  remove(product: IProduct) {
    this.products = this.products.filter((p) => p._id !== product._id);
    this.readSpecs();
    const left = this.products.map((p) => ({
      id: p._id,
      slug: p.slug,
      name: p.name,
    }));
    localStorage.setItem("compareList", JSON.stringify(left));
    this._cdr.detectChanges();
  }

  clear() {
    this.products = [];
    this.specs = [];
    localStorage.removeItem("compareList");
    this._cdr.detectChanges();
  }
}
