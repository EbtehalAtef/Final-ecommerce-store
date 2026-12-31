import { ChangeDetectorRef, Component, inject } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { PasswordValidators } from "../../../core/validators/password.validator";
import { AuthService } from "../../../core/services/auth-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { PasswordField } from "../../shared/password-field/password-field";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink, PasswordField],
  selector: "app-signup",
  templateUrl: "./signup.html",
})
export class Signup {
  error = "";
  sending = false;
  done = false;
  signupForm = new FormGroup({
    name: new FormControl("", [Validators.required]),
    email: new FormControl("", [Validators.required, Validators.email]),
    password: new FormControl("", [
      Validators.required,
      PasswordValidators.strongPassword(),
    ]),
    referralCode: new FormControl(""),
  });

  private _auth = inject(AuthService);
  private _cdr = inject(ChangeDetectorRef);
  private _router = inject(Router);
  private _route = inject(ActivatedRoute);

  signup() {
    if (this.sending) {
      return;
    }
    this.error = "";
    if (this.signupForm.invalid) {
      this.error = this.signupForm.controls.password.hasError(
        "passwordStrength",
      )
        ? "Password must be at least 8 characters with a number, an uppercase letter, a lowercase letter and a special character"
        : "Name, a valid email and a password are required";
      return;
    }
    this.sending = true;
    this._auth
      .signup(
        this.signupForm.value as {
          name: string;
          email: string;
          password: string;
          referralCode: string;
        },
      )
      .subscribe({
        next: () => {
          // the account exists: sign the customer in and carry on where they were
          const back = this._route.snapshot.queryParamMap.get("returnUrl");
          this._auth
            .login({
              email: String(this.signupForm.value.email || ""),
              password: String(this.signupForm.value.password || ""),
            })
            .subscribe({
              next: (res) => {
                this.sending = false;
                this._auth.setToken(res.data);
                this._router.navigateByUrl(back || "/home");
                this._cdr.detectChanges();
              },
              error: () => {
                // the store asks for the email to be confirmed first
                this.sending = false;
                this._router.navigate(["/login"], {
                  queryParams: back
                    ? { registered: "1", returnUrl: back }
                    : { registered: "1" },
                });
                this._cdr.detectChanges();
              },
            });
        },
        error: (err) => {
          this.sending = false;
          this.error = err.error?.error || "signup failed";
          this._cdr.detectChanges();
        },
      });
  }
}
