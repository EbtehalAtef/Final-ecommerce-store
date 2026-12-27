import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-unsubscribe",
  templateUrl: "./unsubscribe.html",
})
export class Unsubscribe implements OnInit {
  state: "working" | "done" | "failed" = "working";
  message = "";
  private _route = inject(ActivatedRoute);
  private _http = inject(HttpClient);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.send();
  }

  send() {
    const id = String(this._route.snapshot.queryParamMap.get("alert") || "");
    const sig = String(this._route.snapshot.queryParamMap.get("sig") || "");
    if (!id || !sig) {
      this.state = "failed";
      this.message =
        "This unsubscribe link is not complete. Open the link from the email again.";
      this._cdr.detectChanges();
      return;
    }
    this.state = "working";
    this.message = "";
    this._http
      .post<{ message: string }>(
        environment.apiURL + "/product/stock-alert/unsubscribe",
        { id, sig },
      )
      .subscribe({
        next: (res) => {
          this.state = "done";
          this.message =
            res.message ||
            "You will not hear from us about this product again.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.state = "failed";
          this.message =
            err.error?.error ||
            "We could not turn the alert off now. Try again in a moment.";
          this._cdr.detectChanges();
        },
      });
  }
}
