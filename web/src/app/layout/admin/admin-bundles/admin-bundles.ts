import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";

interface IBundlePiece {
  product: string;
  name: string;
  quantity: number;
  price: number;
}
interface IBundle {
  _id: string;
  name: string;
  slug: string;
  price: number;
  piecesSum: number;
  saving: number;
  inStock: boolean;
  pieces: IBundlePiece[];
}
interface IProductRow {
  _id: string;
  name: string;
  price: number;
}

@Component({
  imports: [TPipe, FormsModule],
  selector: "app-admin-bundles",
  templateUrl: "./admin-bundles.html",
})
export class AdminBundles implements OnInit {
  bundles: IBundle[] = [];
  products: IProductRow[] = [];
  productSearch = "";
  searchMessage = "";
  name = "";
  price: number | null = null;
  chosen: { product: string; quantity: number }[] = [
    { product: "", quantity: 1 },
  ];
  message = "";
  saved = "";
  creating = false;
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
    this.searchProducts();
  }

  searchProducts() {
    this.searchMessage = "";
    const term = this.productSearch.trim();
    const path = term
      ? "/product?search=" + encodeURIComponent(term) + "&limit=100"
      : "/product?limit=100";
    this._admin.getList<IProductRow>(path).subscribe({
      next: (res) => {
        this.products = res.data || [];
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.products = [];
        this.searchMessage = err.error?.error || "could not load the products";
        this._cdr.detectChanges();
      },
    });
  }

  load() {
    this._admin.getList<IBundle>("/bundle").subscribe({
      next: (res) => {
        this.message = "";
        this.bundles = res.data || [];
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.message = err.error?.error || "could not load the bundles";
        this._cdr.detectChanges();
      },
    });
  }

  addPiece() {
    this.chosen.push({ product: "", quantity: 1 });
  }

  removePiece(index: number) {
    this.chosen.splice(index, 1);
    if (this.chosen.length == 0) {
      this.chosen.push({ product: "", quantity: 1 });
    }
  }

  save() {
    if (this.creating) {
      return;
    }
    this.saved = "";
    this.message = "";
    const pieces = this.chosen
      .filter((p) => p.product)
      .map((p) => ({ product: p.product, quantity: Number(p.quantity) }));
    if (!this.name.trim()) {
      return;
    }
    if (pieces.length == 0) {
      this.message = "Choose at least one product for the bundle";
      this._cdr.detectChanges();
      return;
    }
    const body: {
      name: string;
      products: { product: string; quantity: number }[];
      price?: number;
    } = { name: this.name.trim(), products: pieces };
    const typedPrice =
      this.price === null || this.price === undefined
        ? null
        : Number(this.price);
    if (typedPrice !== null && !Number.isNaN(typedPrice)) {
      body.price = typedPrice;
    }
    this.creating = true;
    this._admin.add<IBundle>("/bundle", body).subscribe({
      next: () => {
        this.creating = false;
        this.saved = "Bundle created.";
        this.name = "";
        this.price = null;
        this.chosen = [{ product: "", quantity: 1 }];
        this.load();
      },
      error: (err) => {
        this.creating = false;
        this.message = err.error?.error || "could not create the bundle";
        this._cdr.detectChanges();
      },
    });
  }

  remove(bundle: IBundle) {
    if (!confirm('Delete the bundle "' + bundle.name + '"?')) {
      return;
    }
    this._admin.remove<IBundle>("/bundle/" + bundle._id).subscribe({
      next: () => {
        this.saved = "Bundle deleted.";
        this.load();
      },
      error: (err) => {
        this.message = err.error?.error || "could not delete the bundle";
        this._cdr.detectChanges();
      },
    });
  }

  get chosenSum() {
    return this.chosen.reduce((sum, p) => {
      const found = this.products.find((x) => x._id === p.product);
      return sum + (found ? found.price * Number(p.quantity || 0) : 0);
    }, 0);
  }
}
