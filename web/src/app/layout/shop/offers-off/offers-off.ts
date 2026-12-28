import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-offers-off",
  templateUrl: "./offers-off.html",
})
export class OffersOff implements OnInit {
  state = "working";
  error = "";
  private _route = inject(ActivatedRoute);
  private _http = inject(HttpClient);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    const token = this._route.snapshot.paramMap.get("token") || "";
    this._http
      .post<{ message: string }>(
        environment.apiURL + "/newsletter/unsubscribe/" + token,
        {},
      )
      .subscribe({
        next: () => {
          this.state = "done";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.state = "failed";
          this.error = err.error?.error || "this link is not valid";
          this._cdr.detectChanges();
        },
      });
  }
}
