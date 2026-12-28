import { DatePipe } from "@angular/common";
import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { AuthService, ISession } from "../../../core/services/auth-service";
import { ShopService } from "../../../core/services/shop-service";
import { HttpClient } from "@angular/common/http";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule, FormsModule, RouterLink, DatePipe],
  selector: "app-profile",
  templateUrl: "./profile.html",
})
export class Profile implements OnInit, OnDestroy {
  error = "";
  sending = false;
  sessions: ISession[] = [];
  saved = false;
  auth = inject(AuthService);
  profileForm = new FormGroup({
    name: new FormControl(""),
    phone: new FormControl(""),
  });
  private _cdr = inject(ChangeDetectorRef);
  private _shop = inject(ShopService);
  private _http = inject(HttpClient);
  preferences = {
    inApp: true,
    email: true,
    orderUpdates: true,
    promotions: false,
  };
  preferencesSaved = false;
  preferencesLoaded = false;
  sessionsLoading = false;
  closingSession = "";
  loggingOut = false;
  preferencesError = "";
  private subscriptions = new Subscription();

  pointsValue = 0;
  verifyMsg = "";
  newsletterOn = true;
  newsletterMsg = "";

  resendVerification() {
    this.verifyMsg = "";
    this._http
      .post<{ message: string }>(
        environment.apiURL + "/auth/resend-verification",
        {},
      )
      .subscribe({
        next: (res) => {
          this.verifyMsg = res.message;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.verifyMsg = err.error?.error || "could not send the link";
          this._cdr.detectChanges();
        },
      });
  }

  loadPointsValue() {
    this._shop.loyaltySettings().subscribe({
      next: (res) => {
        this.pointsValue = res.data.valuePerPoint;
        this._cdr.detectChanges();
      },
      error: () => {
        this.pointsValue = 0;
      },
    });
  }

  ngOnInit(): void {
    this.loadPointsValue();
    this.subscriptions.add(
      this.auth.getUser().subscribe((u) => {
        if (u) {
          this.profileForm.patchValue({ name: u.name, phone: u.phone || "" });
          this.newsletterOn = u.newsletter !== false;
          this.loadSessions();
          this.loadPreferences();
        } else {
          this.sessions = [];
        }
        this._cdr.detectChanges();
      }),
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  save() {
    if (this.sending) {
      return;
    }
    this.error = "";
    this.saved = false;
    const v = this.profileForm.value;
    if (!v.name?.trim() || !v.phone?.trim()) {
      this.error = "Write your name and phone number";
      return;
    }
    this.sending = true;
    this.auth.updateProfile({ name: v.name, phone: v.phone }).subscribe({
      next: () => {
        this.sending = false;
        this.saved = true;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.sending = false;
        this.error = err.error?.error || "could not save";
        this._cdr.detectChanges();
      },
    });
  }

  loadSessions() {
    this.sessionsLoading = true;
    this.auth.mySessions().subscribe({
      next: (res) => {
        this.sessions = res.data;
        this.sessionsLoading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.sessions = [];
        this.sessionsLoading = false;
        this.error =
          err.error?.error || "could not load the devices you are signed in on";
        this._cdr.detectChanges();
      },
    });
  }

  closeSession(id: string) {
    if (this.closingSession) {
      return;
    }
    this.closingSession = id;
    this.auth.closeSession(id).subscribe({
      next: () => {
        this.closingSession = "";
        this.loadSessions();
      },
      error: (err) => {
        this.closingSession = "";
        this.error = err.error?.error || "could not close the device";
        this._cdr.detectChanges();
      },
    });
  }

  loadPreferences() {
    this._http
      .get<{
        message: string;
        data: {
          inApp: boolean;
          email: boolean;
          orderUpdates: boolean;
          promotions: boolean;
        };
      }>(environment.apiURL + "/notification/preferences")
      .subscribe({
        next: (res) => {
          this.preferences = res.data;
          this.preferencesLoaded = true;
          this.preferencesError = "";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.preferencesLoaded = false;
          this.preferencesError =
            err.error?.error || "could not load what you want to hear about";
          this._cdr.detectChanges();
        },
      });
  }

  retryPreferences() {
    this.preferencesError = "";
    this.loadPreferences();
  }

  saveNewsletter() {
    this.newsletterMsg = "";
    this._http
      .put<{ message: string }>(environment.apiURL + "/newsletter/me", {
        newsletter: this.newsletterOn,
      })
      .subscribe({
        next: () => {
          this.newsletterMsg = this.newsletterOn
            ? "You are on the offers list."
            : "You are off the offers list.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.newsletterMsg = err.error?.error || "could not save that";
          this._cdr.detectChanges();
        },
      });
  }

  savePreferences() {
    if (!this.preferencesLoaded) {
      return;
    }
    this.saveNewsletter();
    this.preferencesSaved = false;
    this._http
      .put<{
        message: string;
        data: {
          inApp: boolean;
          email: boolean;
          orderUpdates: boolean;
          promotions: boolean;
        };
      }>(environment.apiURL + "/notification/preferences", this.preferences)
      .subscribe({
        next: (res) => {
          this.preferences = res.data;
          this.preferencesSaved = true;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.error =
            err.error?.error || "could not save what you want to hear about";
          this._cdr.detectChanges();
        },
      });
  }

  logoutAll() {
    if (this.loggingOut) {
      return;
    }
    this.loggingOut = true;
    this.auth.logoutAll().subscribe({
      error: (err) => {
        this.loggingOut = false;
        this.error = err.error?.error || "could not logout";
        this._cdr.detectChanges();
      },
    });
  }
}
