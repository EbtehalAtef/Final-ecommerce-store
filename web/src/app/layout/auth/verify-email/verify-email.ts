import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-verify-email",
  templateUrl: "./verify-email.html",
})
export class VerifyEmail implements OnInit {
  state: "checking" | "done" | "failed" = "checking";
  error = "";
  private _route = inject(ActivatedRoute);
  private _http = inject(HttpClient);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    const token = this._route.snapshot.queryParamMap.get("token") || "";
    if (!token) {
      this.state = "failed";
      this.error = "The link has no code in it.";
      return;
    }
    this._http
      .post<{ message: string }>(environment.apiURL + "/auth/verify-email", {
        token,
      })
      .subscribe({
        next: () => {
          this.state = "done";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.state = "failed";
          this.error = err.error?.error || "could not confirm the email";
          this._cdr.detectChanges();
        },
      });
  }
}
