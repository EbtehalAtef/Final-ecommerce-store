import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { cairoDate } from "../../../core/date";
import { Pager } from "../../../shared/pager/pager";
import { IAdminProduct } from "../../../core/models/product.model";
import { IInventoryMovement } from "../../../core/models/inventory.model";
import { ILowStockProduct } from "../../../core/models/inventory.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule, Pager],
  selector: "app-admin-inventory",
  templateUrl: "./admin-inventory.html",
})
export class AdminInventory implements OnInit {
  lowStock: ILowStockProduct[] = [];
  lowStockPage = 1;
  lowStockPages = 1;
  lowStockTotal = 0;
  lowStockThreshold = 3;
  movements: IInventoryMovement[] = [];
  productsList: IAdminProduct[] = [];
  types = ["PURCHASE", "SALE", "CANCELLATION", "ADJUSTMENT", "DAMAGED"];
  filterType = "";
  page = 1;
  pages = 1;
  message = "";
  loadError = "";
  ok = "";
  saving = false;
  lowLoading = false;
  ledgerLoading = false;
  productsLoading = false;
  cairoDate = cairoDate;
  moveForm = new FormGroup({
    productId: new FormControl(""),
    type: new FormControl("PURCHASE"),
    quantity: new FormControl(""),
    reason: new FormControl(""),
  });
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.reload();
  }

  reload() {
    this.loadProducts();
    this.loadLow();
    this.load();
  }

  loadProducts() {
    this.productsLoading = true;
    this._admin.getList<IAdminProduct>("/product?limit=all").subscribe({
      next: (res) => {
        this.productsList = res.data;
        this.productsLoading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.productsLoading = false;
        this.loadError = err.error?.error || "could not load the products";
        this._cdr.detectChanges();
      },
    });
  }

  loadLow(page = this.lowStockPage) {
    this.lowStockPage = page;
    this.lowLoading = true;
    this._admin
      .getList<ILowStockProduct>("/inventory/low-stock?page=" + page)
      .subscribe({
        next: (res) => {
          this.lowStock = res.data;
          this.lowStockPages = res.pages ?? 1;
          this.lowStockTotal = res.total ?? res.data.length;
          this.lowLoading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.lowStock = [];
          this.lowLoading = false;
          this.loadError =
            err.error?.error || "could not load the low stock list";
          this._cdr.detectChanges();
        },
      });
  }

  load() {
    this.ledgerLoading = true;
    this._admin
      .getList<IInventoryMovement>(
        "/inventory?page=" +
          this.page +
          (this.filterType ? "&type=" + this.filterType : ""),
      )
      .subscribe({
        next: (res) => {
          this.movements = res.data;
          this.pages = res.pages ?? 1;
          if (this.page > this.pages) {
            this.page = this.pages;
            this.load();
            return;
          }
          this.ledgerLoading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.movements = [];
          this.ledgerLoading = false;
          this.loadError = err.error?.error || "could not load the movements";
          this._cdr.detectChanges();
        },
      });
  }

  changePage(n: number) {
    this.movements = [];
    this.page = n;
    this.load();
  }

  changeLowPage(n: number) {
    this.loadLow(n);
  }

  filter(event: Event) {
    this.filterType = (event.target as HTMLInputElement).value;
    this.page = 1;
    this.load();
  }

  private moveKey = "";

  get moveProblem() {
    const v = this.moveForm.value;
    if (!v.productId) {
      return "Choose the product first";
    }
    const typed = String(
      v.quantity === null || v.quantity === undefined ? "" : v.quantity,
    ).trim();
    const quantity = Number(typed);
    if (typed === "" || !Number.isInteger(quantity) || quantity === 0) {
      return "Write a whole number of pieces that is not 0";
    }
    if (v.type !== "ADJUSTMENT" && quantity < 0) {
      return "A " + v.type + " quantity has to be more than 0";
    }
    const reason = String(v.reason || "").trim();
    if (!reason) {
      return "Write why the stock changes";
    }
    if (reason.length > 200) {
      return "Keep the reason under 200 letters";
    }
    return "";
  }

  get canSave() {
    return (
      this.productsList.length > 0 && !this.saving && this.moveProblem === ""
    );
  }

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    this.ok = "";
    const problem = this.moveProblem;
    if (problem) {
      this.message = problem;
      this._cdr.detectChanges();
      return;
    }
    const v = this.moveForm.value;
    if (!this.moveKey) {
      this.moveKey = crypto.randomUUID();
    }
    this.saving = true;
    this._admin
      .add(
        "/inventory",
        {
          productId: v.productId,
          type: v.type,
          quantity: Number(v.quantity),
          reason: v.reason,
        },
        { "Idempotency-Key": this.moveKey },
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.moveKey = "";
          this.ok = "Saved";
          this.moveForm.patchValue({ quantity: "", reason: "" });
          this.page = 1;
          this.reload();
        },
        error: (err) => {
          this.saving = false;
          if (err.status >= 400 && err.status < 500) {
            this.moveKey = "";
          }
          this.message = err.error?.error || "could not save";
          this._cdr.detectChanges();
        },
      });
  }
}
