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
import { ICategory } from "../../../core/models/category.model";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-categories-edit",
  templateUrl: "./admin-categories-edit.html",
})
export class AdminCategoriesEdit implements OnInit, OnDestroy {
  categoriesList: ICategory[] = [];
  editId = "";
  message = "";
  loadError = "";
  loading = true;
  saving = false;
  imgURL = "";
  imageFile: File | null = null;
  imageMessage = "";
  staticURL = environment.filesURL;
  categoryForm = new FormGroup({
    name: new FormControl(""),
    slug: new FormControl(""),
    parent: new FormControl(""),
    isVisible: new FormControl("true"),
  });
  private _admin = inject(AdminService);
  private _router = inject(Router);
  private _route = inject(ActivatedRoute);
  private _cdr = inject(ChangeDetectorRef);
  private routeSub?: Subscription;
  private loadSub?: Subscription;

  ngOnInit(): void {
    this.routeSub = this._route.paramMap.subscribe((params) => {
      this.loadSub?.unsubscribe();
      this.message = "";
      this.loadError = "";
      this.loading = true;
      this.editId = "";
      const id = params.get("id");
      if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) {
        this.loading = false;
        this.loadError = "Invalid category ID.";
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
  }

  load(id: string) {
    this.loadSub = this._admin.getList<ICategory>("/category").subscribe({
      next: (res) => {
        this.categoriesList = res.data;
        const c = res.data.find((item) => item._id == id);
        if (!c) {
          this.loading = false;
          this.loadError =
            "Could not load this category. It may no longer exist. Return to the list and try again.";
          this._cdr.detectChanges();
          return;
        }
        this.categoryForm.patchValue({
          name: c.name,
          slug: c.slug,
          parent: c.parent || "",
          isVisible: String(c.isVisible),
        });
        this.imgURL = c.imgURL || "";
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.loadError =
          err.error?.error ||
          "Could not load this category. It may no longer exist. Return to the list and try again.";
        this._cdr.detectChanges();
      },
    });
  }

  pickImage(event: Event) {
    const input = event.target as HTMLInputElement;
    this.imageFile =
      input.files && input.files.length > 0 ? input.files[0] : null;
  }

  uploadImage() {
    this.imageMessage = "";
    if (!this.imageFile) {
      this.imageMessage = "choose an image file first";
      return;
    }
    this._admin
      .uploadImage("/category/" + this.editId + "/image", this.imageFile)
      .subscribe({
        next: () => {
          this.imageMessage = "Picture saved.";
          this.imageFile = null;
          this.load(this.editId);
        },
        error: (err) => {
          this.imageMessage = err.error?.error || "could not save the picture";
          this._cdr.detectChanges();
        },
      });
  }

  save() {
    if (this.loading || this.loadError || this.saving || !this.editId) {
      return;
    }
    this.message = "";
    const v = this.categoryForm.value;
    this.saving = true;
    this._admin
      .update("/category/" + this.editId, {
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
          this.message = err.error?.error || "could not save";
          this._cdr.detectChanges();
        },
      });
  }
}
