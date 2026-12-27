import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { AdminService } from "../../../core/services/admin-service";
import { AdminForm } from "../../../shared/admin-form/admin-form";
import { IAdminProduct } from "../../../core/models/product.model";
import { IAdminHomeSection } from "../../../core/models/home.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-home-sections-edit",
  templateUrl: "./admin-home-sections-edit.html",
})
export class AdminHomeSectionsEdit implements OnInit, OnDestroy {
  productsList: IAdminProduct[] = [];
  selectedIds: string[] = [];
  editId = "";
  message = "";
  loadError = "";
  loading = true;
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
  private _route = inject(ActivatedRoute);
  private _cdr = inject(ChangeDetectorRef);
  private routeSub?: Subscription;
  private loadSub?: Subscription;
  private productsSub?: Subscription;

  ngOnInit(): void {
    this.productsSub = this._admin
      .getList<IAdminProduct>("/product?limit=all")
      .subscribe({
        next: (res) => {
          this.productsList = res.data;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.productsList = [];
          this.message =
            err.error?.error ||
            "could not load the products, so the picker is empty";
          this._cdr.detectChanges();
        },
      });
    this.routeSub = this._route.paramMap.subscribe((params) => {
      this.loadSub?.unsubscribe();
      this.message = "";
      this.loadError = "";
      this.loading = true;
      this.editId = "";
      this.selectedIds = [];
      const id = params.get("id");
      if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) {
        this.loading = false;
        this.loadError = "Invalid section ID.";
        this._cdr.detectChanges();
        return;
      }
      this.editId = id;
      this.load(id);
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.loadSub?.unsubscribe();
    this.productsSub?.unsubscribe();
  }

  load(id: string) {
    this.loadSub = this._admin
      .getList<IAdminHomeSection>("/home/sections")
      .subscribe({
        next: (res) => {
          const s = res.data.find((item) => item._id == id);
          if (!s) {
            this.loading = false;
            this.loadError =
              "Could not load this section. It may no longer exist. Return to the list and try again.";
            this._cdr.detectChanges();
            return;
          }
          this.selectedIds = s.products.map((p) =>
            typeof p == "string" ? p : p._id,
          );
          this.sectionForm.patchValue({
            title: s.title,
            slug: s.slug,
            sortOrder: String(s.sortOrder ?? 0),
            isVisible: String(s.isVisible),
            season: s.season || "all",
          });
          this.loading = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.loading = false;
          this.loadError =
            err.error?.error ||
            "Could not load this section. It may no longer exist. Return to the list and try again.";
          this._cdr.detectChanges();
        },
      });
  }

  hasProduct(productId: string) {
    return this.selectedIds.includes(productId);
  }

  toggleProduct(productId: string, event: Event) {
    if ((event.target as HTMLInputElement).checked) {
      if (!this.selectedIds.includes(productId)) {
        this.selectedIds.push(productId);
      }
    } else {
      this.selectedIds = this.selectedIds.filter((id) => id != productId);
    }
  }

  save() {
    if (this.loading || this.loadError || this.saving || !this.editId) {
      return;
    }
    this.message = "";
    const v = this.sectionForm.value;
    const order = Number(v.sortOrder);
    if (!Number.isInteger(order) || order < 0) {
      this.message = "the order must be a whole number, 0 or more";
      this._cdr.detectChanges();
      return;
    }
    this.saving = true;
    this._admin
      .update("/home/sections/" + this.editId, {
        title: v.title,
        slug: v.slug,
        sortOrder: order,
        isVisible: v.isVisible == "true",
        season: v.season,
        products: this.selectedIds,
      })
      .subscribe({
        next: () => {
          this.saving = false;
          this._router.navigate(["/admin/home-sections"]);
        },
        error: (err) => {
          this.saving = false;
          this.message = err.error?.error || "could not save the section";
          this._cdr.detectChanges();
        },
      });
  }
}
