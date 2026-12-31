import { ChangeDetectorRef, Component, inject } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { filter, take } from "rxjs";
import { AuthService } from "../../../core/services/auth-service";
import { GuestCartService } from "../../../core/services/guest-cart-service";
import { ShopService } from "../../../core/services/shop-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { PasswordField } from "../../shared/password-field/password-field";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink, PasswordField],
  selector: "app-login",
  templateUrl: "./login.html",
})
export class Login {
  error = "";
  done = false;
  sending = false;
  note = "";
  loginForm = new FormGroup({
    email: new FormControl("", [Validators.required, Validators.email]),
    password: new FormControl("", [Validators.required]),
  });

  notes: string[] = [];
  private _auth = inject(AuthService);
  private _guestCart = inject(GuestCartService);
  private _shop = inject(ShopService);
  private _cdr = inject(ChangeDetectorRef);
  private _router = inject(Router);
  private _route = inject(ActivatedRoute);

  get returnUrl(): string {
    return this._route.snapshot.queryParamMap.get("returnUrl") || "";
  }

  constructor() {
    const q = this._route.snapshot.queryParamMap;
    if (q.get("changed")) {
      this.note =
        "Your password changed and the old session ended. Log in with the new password.";
    } else if (q.get("registered")) {
      this.note =
        "Your account is made. If the store asks you to confirm your email, open the link we sent you, then log in.";
    }
  }

  private goNext() {
    this._auth
      .getUser()
      .pipe(
        filter((u) => !!u),
        take(1),
      )
      .subscribe((u) => {
        const back = this._route.snapshot.queryParamMap.get("returnUrl");
        if (back && u!.role != "admin") {
          this._router.navigateByUrl(back);
          return;
        }
        this._router.navigateByUrl(u!.role == "admin" ? "/admin" : "/home");
      });
  }

  login() {
    if (this.sending) {
      return;
    }
    this.error = "";
    if (this.loginForm.invalid) {
      this.error = "Enter a valid email and the password";
      return;
    }
    this.sending = true;
    this._auth
      .login(this.loginForm.value as { email: string; password: string })
      .subscribe({
        next: (res) => {
          this._auth.setToken(res.data);
          const guestItems = this._guestCart.getItems();
          if (guestItems.length > 0) {
            this._shop.mergeCart(guestItems).subscribe({
              next: (res) => {
                const merged =
                  res.data && Array.isArray(res.data.merged)
                    ? res.data.merged
                    : [];
                for (const key of merged) {
                  const parts = String(key).split("|");
                  this._guestCart.deleteItem(parts[0], parts[1] || "");
                }
                this.notes = res.notes || [];
                this._cdr.detectChanges();
                if (this.notes.length == 0) {
                  this.goNext();
                }
              },
              error: (err) => {
                if (err.status === 403) {
                  this._cdr.detectChanges();
                  this.goNext();
                  return;
                }
                this.notes = [
                  "Your saved cart could not be added to your account now. It is still saved in this browser. Log in again to add it.",
                ];
                this._cdr.detectChanges();
              },
            });
          }
          this.done = true;
          this._cdr.detectChanges();
          if (guestItems.length == 0) {
            this.goNext();
          }
        },
        error: (err) => {
          this.sending = false;
          this.error = err.error?.error || "login failed";
          this._cdr.detectChanges();
        },
      });
  }
}
