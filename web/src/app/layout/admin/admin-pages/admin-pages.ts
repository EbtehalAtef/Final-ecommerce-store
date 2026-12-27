import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { IPage } from "../../../core/models/content.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule],
  selector: "app-admin-pages",
  templateUrl: "./admin-pages.html",
})
export class AdminPages implements OnInit {
  pagesList: IPage[] = [];
  editSlug = "";
  message = "";
  loadError = "";
  saving = false;
  pageForm = new FormGroup({
    title: new FormControl(""),
    content: new FormControl(""),
  });
  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load() {
    this.loadError = "";
    this._admin.getList<IPage>("/page").subscribe({
      next: (res) => {
        this.pagesList = res.data;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.pagesList = [];
        this.loadError = err.error?.error || "could not load the pages";
        this._cdr.detectChanges();
      },
    });
  }

  edit(p: IPage) {
    this.editSlug = p.slug;
    this.pageForm.patchValue({ title: p.title, content: p.content });
    this.pageForm.markAsPristine();
  }

  save() {
    if (this.saving) {
      return;
    }
    this.message = "";
    this.saving = true;
    this._admin
      .update("/page/" + this.editSlug, this.pageForm.value)
      .subscribe({
        next: () => {
          this.saving = false;
          this.pageForm.markAsPristine();
          this.editSlug = "";
          this.load();
        },
        error: (err) => {
          this.saving = false;
          this.message = err.error?.error || "could not save";
          this._cdr.detectChanges();
        },
      });
  }
}
