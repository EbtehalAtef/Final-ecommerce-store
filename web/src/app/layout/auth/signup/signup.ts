import { ChangeDetectorRef, Component, inject } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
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
          this.sending = false;
          this.done = true;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.sending = false;
          this.error = err.error?.error || "signup failed";
          this._cdr.detectChanges();
        },
      });
  }
}
