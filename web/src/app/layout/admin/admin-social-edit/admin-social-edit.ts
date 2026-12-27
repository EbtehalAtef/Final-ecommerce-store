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
import { ContentService } from "../../../core/services/content-service";
import { ISocial } from "../../../core/models/content.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-social-edit",
  templateUrl: "./admin-social-edit.html",
})
export class AdminSocialEdit implements OnInit, OnDestroy {
  editId = "";
  message = "";
  loadError = "";
  loading = true;
  saving = false;
  socialForm = new FormGroup({
    name: new FormControl(""),
    url: new FormControl(""),
  });
  private _admin = inject(AdminService);
  private _content = inject(ContentService);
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
        this.loadError = "Invalid link ID.";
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
    this.loadSub = this._admin.getList<ISocial>("/social").subscribe({
      next: (res) => {
        const s = res.data.find((item) => item._id == id);
        if (!s) {
          this.loading = false;
          this.loadError =
            "Could not load this link. It may no longer exist. Return to the list and try again.";
          this._cdr.detectChanges();
          return;
        }
        this.socialForm.patchValue({ name: s.name, url: s.url });
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.loadError =
          err.error?.error ||
          "Could not load this link. It may no longer exist. Return to the list and try again.";
        this._cdr.detectChanges();
      },
    });
  }

  save() {
    if (this.loading || this.loadError || this.saving || !this.editId) {
      return;
    }
    this.message = "";
    this.saving = true;
    this._admin
      .update("/social/" + this.editId, this.socialForm.value)
      .subscribe({
        next: () => {
          this.saving = false;
          this._content.refreshSocials();
          this._router.navigate(["/admin/social"]);
        },
        error: (err) => {
          this.saving = false;
          this.message = err.error?.error || "could not save";
          this._cdr.detectChanges();
        },
      });
  }
}
