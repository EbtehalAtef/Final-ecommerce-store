import { environment } from "../../../../environments/environment";
import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { AdminService } from "../../../core/services/admin-service";
import { Pager } from "../../../shared/pager/pager";
import { IAdminProduct } from "../../../core/models/product.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink, Pager],
  selector: "app-admin-products-list",
  templateUrl: "./admin-products-list.html",
})
export class AdminProductsList implements OnInit {
  productsList: IAdminProduct[] = [];
  message = "";
  page = 1;
  pages = 1;
  loading = false;
  staticURL = environment.filesURL;
  importBusy = false;
  importReport: {
    created: number;
    skipped: number;
    errors: { line: number; reason: string }[];
  } | null = null;
  importError = "";
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  importCsv(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) {
      return;
    }
    this.importBusy = true;
    this.importReport = null;
    this.importError = "";
    const body = new FormData();
    body.append("file", file);
    this._admin
      .add<{
        created: number;
        skipped: number;
        errors: { line: number; reason: string }[];
      }>("/product/import", body)
      .subscribe({
        next: (res) => {
          this.importBusy = false;
          this.importReport = res.data;
          this.load();
        },
        error: (err) => {
          this.importBusy = false;
          this.importError = err.error?.error || "could not read the file";
          this._cdr.detectChanges();
        },
      });
    input.value = "";
  }

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loading = true;
    this._admin.getList<IAdminProduct>("/product?page=" + this.page).subscribe({
      next: (res) => {
        this.message = "";
        this.productsList = res.data;
        this.pages = res.pages ?? 1;
        if (this.page > this.pages) {
          this.page = this.pages;
          this.load();
          return;
        }
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.productsList = [];
        this.loading = false;
        this.message = err.error?.error || "could not load the products";
        this._cdr.detectChanges();
      },
    });
  }

  changePage(n: number) {
    this.productsList = [];
    this.page = n;
    this.load();
  }
}
