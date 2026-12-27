import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectorRef,
  Component,
  contentChild,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  TemplateRef,
  ViewChild,
} from "@angular/core";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { AdminService } from "../../core/services/admin-service";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [RouterLink, NgTemplateOutlet, TPipe],
  selector: "app-confirm-delete",
  templateUrl: "./confirm-delete.html",
})
export class ConfirmDelete implements OnInit, OnDestroy {
  @Input({ required: true }) title!: string;
  @Input({ required: true }) listPath!: string;
  @Input({ required: true }) entityLabel!: string;
  @Input({ required: true }) loadUrl!: string;
  @Input({ required: true }) removeUrl!: string;
  @Input() invalidMessage = "";
  @Input() loadById = false;
  @Input() notFoundMessage = "";
  @Output() loaded = new EventEmitter<{ record: any; list: any[] }>();
  details = contentChild<TemplateRef<any>>("details");
  @ViewChild("deleteButton") deleteButton?: ElementRef<HTMLButtonElement>;

  record: any = null;
  message = "";
  loadError = "";
  loading = true;
  pending = false;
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
      this.pending = false;
      this.loading = true;
      const id = params.get("id");
      if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) {
        this.loading = false;
        this.loadError = this.invalidMessage || "Invalid ID.";
        this._cdr.detectChanges();
        return;
      }
      this.load(id);
    });
  }

  ngOnDestroy(): void {
    this.routeSub?.unsubscribe();
    this.loadSub?.unsubscribe();
  }

  load(id: string) {
    if (this.loadById) {
      this.loadSub = this._admin.getOne<any>(this.loadUrl + id).subscribe({
        next: (res) => {
          this.record = res.data;
          this.loading = false;
          this.loaded.emit({ record: res.data, list: [res.data] });
          this._cdr.detectChanges();
          setTimeout(() => this.deleteButton?.nativeElement.focus());
        },
        error: (err) => {
          this.loading = false;
          this.loadError =
            err.error?.error ||
            this.notFoundMessage ||
            "Could not load this record. It may no longer exist. Return to the list and try again.";
          this._cdr.detectChanges();
        },
      });
      return;
    }
    this.loadSub = this._admin.getList<any>(this.loadUrl).subscribe({
      next: (res) => {
        const found = res.data.find((item) => item._id == id);
        if (!found) {
          this.loading = false;
          this.loadError =
            this.notFoundMessage ||
            "Could not load this record. It may no longer exist. Return to the list and try again.";
          this._cdr.detectChanges();
          return;
        }
        this.record = found;
        this.loading = false;
        this.loaded.emit({ record: found, list: res.data });
        this._cdr.detectChanges();
        setTimeout(() => this.deleteButton?.nativeElement.focus());
      },
      error: (err) => {
        this.loading = false;
        this.loadError =
          err.error?.error ||
          this.notFoundMessage ||
          "Could not load this record. It may no longer exist. Return to the list and try again.";
        this._cdr.detectChanges();
      },
    });
  }

  confirmDelete() {
    if (!this.record || this.pending) {
      return;
    }
    this.pending = true;
    this.message = "";
    this._admin.remove(this.removeUrl + this.record._id).subscribe({
      next: () => {
        this.pending = false;
        this._router.navigate([this.listPath]);
      },
      error: (err) => {
        this.pending = false;
        this.message = err.error?.error || "could not complete the action";
        this._cdr.detectChanges();
      },
    });
  }
}
