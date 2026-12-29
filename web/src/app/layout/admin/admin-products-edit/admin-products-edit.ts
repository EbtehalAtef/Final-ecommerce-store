import { environment } from "../../../../environments/environment";
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { AdminService } from "../../../core/services/admin-service";
import { AdminForm } from "../../../shared/admin-form/admin-form";
import { IAdminProduct } from "../../../core/models/product.model";
import { ICategory } from "../../../core/models/category.model";
import { TPipe } from "../../../core/i18n/t.pipe";
import {
  IVariantRow,
  VariantEditor,
} from "../../../shared/variant-editor/variant-editor";

@Component({
  imports: [
    TPipe,
    AdminForm,
    ReactiveFormsModule,
    RouterLink,
    DatePipe,
    VariantEditor,
  ],
  selector: "app-admin-products-edit",
  templateUrl: "./admin-products-edit.html",
})
export class AdminProductsEdit implements OnInit, OnDestroy {
  categoriesList: ICategory[] = [];
  editId = "";
  stockSeen = "";
  versionSeen = "";
  file: File | null = null;
  variantRows: IVariantRow[] = [];
  extraFile: File | null = null;
  extraMessage = "";
  message = "";
  loadError = "";
  loading = true;
  saving = false;
  staticURL = environment.filesURL;
  priceHistory: { from: number; to: number; createdAt: string }[] = [];
  priceLoading = false;
  priceError = "";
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
    stockReason: new FormControl(""),
    season: new FormControl("Summer"),
    attributes: new FormControl(""),
    category: new FormControl(""),
    isAvailable: new FormControl("true"),
  });
  private _admin = inject(AdminService);
  private _router = inject(Router);
  private _route = inject(ActivatedRoute);
  private _cdr = inject(ChangeDetectorRef);
  private routeSub?: Subscription;
  private loadSub?: Subscription;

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
    this.routeSub = this._route.paramMap.subscribe((params) => {
      this.loadSub?.unsubscribe();
      this.file = null;
      this.message = "";
      this.loadError = "";
      this.loading = true;
      this.editId = "";
      const id = params.get("id");
      if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) {
        this.loading = false;
        this.loadError = "Invalid product ID.";
        this._cdr.detectChanges();
        return;
      }
      this.editId = id;
      this.loadPriceHistory();
      this.load(id);
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.loadSub?.unsubscribe();
  }

  load(id: string) {
    this.loadSub = this._admin
      .getList<IAdminProduct>("/product?limit=all")
      .subscribe({
        next: (res) => {
          const p = res.data.find((item) => item._id == id);
          if (!p) {
            this.loading = false;
            this.loadError =
              "Could not load this product. It may no longer exist. Return to the list and try again.";
            this._cdr.detectChanges();
            return;
          }
          this.fill(p);
          this.loading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.loading = false;
          this.loadError =
            err.error?.error ||
            "Could not load this product. It may no longer exist. Return to the list and try again.";
          this._cdr.detectChanges();
        },
      });
  }

  fill(p: IAdminProduct) {
    this.variantRows = (p.variants || []).map((row) => ({
      size: row.size || "",
      color: row.color || "",
      sku: row.sku || "",
      stock: String(row.stock ?? 0),
    }));
    this.stockSeen = String(p.stock);
    this.versionSeen = String(p.__v ?? "");
    this.productForm.patchValue({
      name: p.name,
      slug: p.slug,
      desc: p.desc ?? "",
      price: String(p.price),
      compareAtPrice:
        p.compareAtPrice !== null && p.compareAtPrice !== undefined
          ? String(p.compareAtPrice)
          : "",
      sku: p.sku ?? "",
      images: (p.images || []).join(", "),
      brand: p.brand ?? "",
      weight: Number(p.weight || 0),
      stock: String(p.stock),
      stockReason: "",
      season: p.season ?? "All",
      attributes: (p.attributes || [])
        .map((a) => a.name + ": " + a.value)
        .join("\n"),
      category: p.category ?? "",
      isAvailable: String(p.isAvailable),
    });
  }

  chooseFile(event: Event) {
    const input = event.target as HTMLInputElement;
    this.file = input.files && input.files.length > 0 ? input.files[0] : null;
  }

  loadPriceHistory() {
    if (!this.editId) {
      return;
    }
    this.priceLoading = true;
    this.priceError = "";
    this._admin
      .getOne<{ from: number; to: number; createdAt: string }[]>(
        "/product/" + this.editId + "/price-history",
      )
      .subscribe({
        next: (res) => {
          this.priceHistory = res.data || [];
          this.priceLoading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.priceHistory = [];
          this.priceLoading = false;
          this.priceError =
            err.error?.error || "could not load the price history";
          this._cdr.detectChanges();
        },
      });
  }

  get imageList(): string[] {
    return String(this.productForm.value.images || "")
      .split(",")
      .map((one) => one.trim())
      .filter((one) => one !== "");
  }

  chooseExtra(event: Event) {
    const input = event.target as HTMLInputElement;
    this.extraFile =
      input.files && input.files.length > 0 ? input.files[0] : null;
  }

  uploadExtra() {
    this.extraMessage = "";
    if (!this.extraFile) {
      this.extraMessage = "choose an image file first";
      return;
    }
    this._admin
      .uploadImage("/product/" + this.editId + "/images", this.extraFile)
      .subscribe({
        next: () => {
          this.extraMessage = "Picture added.";
          this.extraFile = null;
          this.load(this.editId);
        },
        error: (err) => {
          this.extraMessage = err.error?.error || "could not add the picture";
          this._cdr.detectChanges();
        },
      });
  }

  dropImage(picture: string) {
    const left = this.imageList.filter((one) => one !== picture);
    this.productForm.patchValue({ images: left.join(",") });
  }

  save() {
    if (this.loading || this.loadError || this.saving || !this.editId) {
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
      form.set("variants", JSON.stringify(rows));
      form.delete("stock");
      form.delete("expectedStock");
    } else {
      form.append("expectedStock", this.stockSeen);
    }
    form.append("expectedVersion", this.versionSeen);
    if (this.file) {
      form.append("img", this.file);
    }
    this.saving = true;
    this._admin.update("/product/" + this.editId, form).subscribe({
      next: () => {
        this.saving = false;
        this._router.navigate(["/admin/products"]);
      },
      error: (err) => {
        this.saving = false;
        this.message = err.error?.error || "could not save";
        if (err.status == 409) {
          this.stockSeen = String(err.error.currentStock);
          this.productForm.patchValue({ stock: err.error.currentStock });
          this.load(this.editId);
        }
        this._cdr.detectChanges();
      },
    });
  }
}
