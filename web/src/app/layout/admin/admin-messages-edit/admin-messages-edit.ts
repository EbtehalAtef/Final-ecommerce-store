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
import { cairoDate } from "../../../core/date";
import { IMessage } from "../../../core/models/message.model";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink],
  selector: "app-admin-messages-edit",
  templateUrl: "./admin-messages-edit.html",
})
export class AdminMessagesEdit implements OnInit, OnDestroy {
  record: IMessage | null = null;
  editId = "";
  message = "";
  loadError = "";
  loading = true;
  saving = false;
  cairoDate = cairoDate;
  messageForm = new FormGroup({
    status: new FormControl("Pending"),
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
      this.record = null;
      this.message = "";
      this.loadError = "";
      this.loading = true;
      this.editId = "";
      const id = params.get("id");
      if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) {
        this.loading = false;
        this.loadError = "Invalid message ID.";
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
    this.loadSub = this._admin.getOne<IMessage>("/contact/" + id).subscribe({
      next: (res) => {
        this.record = res.data;
        this.messageForm.patchValue({ status: res.data.status || "Pending" });
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.loadError =
          err.error?.error ||
          "Could not load this message. It may no longer exist. Return to the list and try again.";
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
      .update("/contact/" + this.editId + "/status", this.messageForm.value)
      .subscribe({
        next: () => {
          this.saving = false;
          this._router.navigate(["/admin/messages"]);
        },
        error: (err) => {
          this.saving = false;
          this.message = err.error?.error || "could not complete the action";
          this._cdr.detectChanges();
        },
      });
  }
}
