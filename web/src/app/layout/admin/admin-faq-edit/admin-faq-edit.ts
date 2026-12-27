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
import { IFaq } from "../../../core/models/content.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, AdminForm, ReactiveFormsModule, RouterLink],
  selector: "app-admin-faq-edit",
  templateUrl: "./admin-faq-edit.html",
})
export class AdminFaqEdit implements OnInit, OnDestroy {
  editId = "";
  message = "";
  loadError = "";
  loading = true;
  saving = false;
  faqForm = new FormGroup({
    question: new FormControl(""),
    answer: new FormControl(""),
    order: new FormControl(0),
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
        this.loadError = "Invalid question ID.";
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
    this.loadSub = this._admin.getList<IFaq>("/faq").subscribe({
      next: (res) => {
        const f = res.data.find((item) => item._id == id);
        if (!f) {
          this.loading = false;
          this.loadError =
            "Could not load this question. It may no longer exist. Return to the list and try again.";
          this._cdr.detectChanges();
          return;
        }
        this.faqForm.patchValue({
          question: f.question,
          answer: f.answer,
          order: f.order || 0,
        });
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.loadError =
          err.error?.error ||
          "Could not load this question. It may no longer exist. Return to the list and try again.";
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
    this._admin.update("/faq/" + this.editId, this.faqForm.value).subscribe({
      next: () => {
        this.saving = false;
        this._router.navigate(["/admin/faq"]);
      },
      error: (err) => {
        this.saving = false;
        this.message = err.error?.error || "could not save";
        this._cdr.detectChanges();
      },
    });
  }
}
