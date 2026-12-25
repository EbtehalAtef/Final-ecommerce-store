import { ChangeDetectorRef, Component, inject } from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
import { AuthService } from "../../../core/services/auth-service";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink],
  selector: "app-forgot-password",
  templateUrl: "./forgot-password.html",
})
export class ForgotPassword {
  error = "";
  done = false;
  sending = false;
  form = new FormGroup({
    email: new FormControl("", [Validators.required, Validators.email]),
  });

  private _auth = inject(AuthService);
  private _cdr = inject(ChangeDetectorRef);

  send() {
    this.error = "";
    if (this.form.invalid) {
      this.error = "Enter a valid email";
      return;
    }
    if (this.sending) {
      return;
    }
    this.sending = true;
    this._auth.forgotPassword(this.form.value.email as string).subscribe({
      next: () => {
        this.done = true;
        this.sending = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.error = err.error?.error || "could not send now, try again";
        this.sending = false;
        this._cdr.detectChanges();
      },
    });
  }
}
