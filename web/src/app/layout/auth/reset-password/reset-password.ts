import { ChangeDetectorRef, Component, inject } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { PasswordValidators } from "../../../core/validators/password.validator";
import { AuthService } from "../../../core/services/auth-service";
import { TPipe } from "../../../core/i18n/t.pipe";
import { PasswordField } from "../../shared/password-field/password-field";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink, PasswordField],
  selector: "app-reset-password",
  templateUrl: "./reset-password.html",
})
export class ResetPassword {
  error = "";
  done = false;
  sending = false;
  token = "";
  form = new FormGroup({
    password: new FormControl("", [
      Validators.required,
      PasswordValidators.strongPassword(),
    ]),
    confirm: new FormControl("", [Validators.required]),
  });

  private _auth = inject(AuthService);
  private _route = inject(ActivatedRoute);
  private _cdr = inject(ChangeDetectorRef);

  constructor() {
    this.token = this._route.snapshot.queryParamMap.get("token") || "";
  }

  reset() {
    this.error = "";
    if (
      this.form.controls.password.hasError("passwordStrength") ||
      this.form.controls.password.hasError("required")
    ) {
      this.error =
        "Password must be at least 8 characters with a number, an uppercase letter, a lowercase letter and a special character";
      return;
    }
    if (this.form.value.password !== this.form.value.confirm) {
      this.error = "The two passwords are not the same";
      return;
    }
    if (this.sending) {
      return;
    }
    this.sending = true;
    this._auth
      .resetPassword(this.token, this.form.value.password as string)
      .subscribe({
        next: () => {
          this.done = true;
          this.sending = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.error = err.error?.error || "could not change the password now";
          this.sending = false;
          this._cdr.detectChanges();
        },
      });
  }
}
