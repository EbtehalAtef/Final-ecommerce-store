import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import {
  BehaviorSubject,
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  tap,
} from "rxjs";
import { IUser } from "../models/user.model";

export interface ISession {
  id: string;
  device: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  current: boolean;
}

@Service()
export class AuthService {
  private apiURL = environment.apiURL;
  private _http = inject(HttpClient);
  private token = "";
  private refreshing: Observable<string | null> | null = null;
  private currentUser: BehaviorSubject<IUser | null> =
    new BehaviorSubject<IUser | null>(null);
  private noticeSource: BehaviorSubject<string> = new BehaviorSubject<string>(
    "",
  );
  private owedKey = "moda.logoutOwed";
  private retryStarted = false;

  getUser() {
    return this.currentUser.asObservable();
  }

  get user() {
    return this.currentUser.value;
  }

  get isLoggedIn() {
    return this.token != "";
  }

  get isAdmin() {
    const role = this.currentUser.value?.role;
    return role == "admin" || role == "manager";
  }

  get isOwner() {
    return this.currentUser.value?.role == "admin";
  }

  can(permission: string) {
    const me = this.currentUser.value;
    if (!me) {
      return false;
    }
    if (me.role == "admin") {
      return true;
    }
    if (me.role != "manager") {
      return false;
    }
    return (me.permissions || []).includes(permission);
  }

  get notice() {
    return this.noticeSource.asObservable();
  }

  get noticeNow() {
    return this.noticeSource.value;
  }

  clearNotice() {
    this.noticeSource.next("");
  }

  get revocationOwed() {
    try {
      return localStorage.getItem(this.owedKey) == "1";
    } catch {
      return false;
    }
  }

  private markRevocationOwed() {
    try {
      localStorage.setItem(this.owedKey, "1");
    } catch {}
  }

  private clearRevocationOwed() {
    try {
      localStorage.removeItem(this.owedKey);
    } catch {}
  }

  private retryRevocation() {
    if (!this.revocationOwed) {
      return;
    }
    this._http
      .post(this.apiURL + "/auth/logout", {}, { withCredentials: true })
      .subscribe({
        next: () => {
          this.clearRevocationOwed();
          this.noticeSource.next(
            "The session was closed on the server as well.",
          );
        },
        error: () => {
          this.noticeSource.next(
            "You are logged out on this device. The server could not be told yet, so it will be tried again the next time the site loads.",
          );
        },
      });
  }

  private watchConnection() {
    if (this.retryStarted) {
      return;
    }
    this.retryStarted = true;
    if (typeof window === "undefined") {
      return;
    }
    window.addEventListener("online", () => {
      if (this.revocationOwed && !this.isLoggedIn) {
        this.retryRevocation();
      }
    });
  }

  signup(body: {
    name: string;
    email: string;
    password: string;
    referralCode?: string;
  }) {
    return this._http.post<{ message: string; data: IUser }>(
      this.apiURL + "/user",
      body,
    );
  }

  login(body: { email: string; password: string }) {
    return this._http
      .post<{ message: string; data: string }>(
        this.apiURL + "/auth/login",
        body,
        { withCredentials: true },
      )
      .pipe(
        tap(() => {
          this.clearRevocationOwed();
          this.clearNotice();
        }),
      );
  }

  forgotPassword(email: string) {
    return this._http.post<{ message: string }>(
      this.apiURL + "/auth/forgot-password",
      { email },
    );
  }

  resetPassword(token: string, password: string) {
    return this._http.post<{ message: string }>(
      this.apiURL + "/auth/reset-password",
      { token, password },
    );
  }

  setToken(token: string) {
    this.token = token;
    this._http
      .get<{ message: string; data: IUser }>(this.apiURL + "/user/me")
      .subscribe({
        next: (res) => {
          this.currentUser.next(res.data);
        },
        error: () => {
          this.clearLocal();
        },
      });
  }

  updateProfile(body: { name: string; phone: string }) {
    return this._http
      .put<{ message: string; data: IUser }>(this.apiURL + "/user/me", body)
      .pipe(
        tap((res) => {
          this.currentUser.next(res.data);
        }),
      );
  }

  async restoreSession() {
    this.watchConnection();
    if (this.revocationOwed) {
      this.clearLocal();
      this.retryRevocation();
      return;
    }
    try {
      const res = await firstValueFrom(
        this._http.post<{ message: string; data: string | null }>(
          this.apiURL + "/auth/refresh",
          {},
          { withCredentials: true },
        ),
      );
      if (res.data) {
        this.token = res.data;
        const me = await firstValueFrom(
          this._http.get<{ message: string; data: IUser }>(
            this.apiURL + "/user/me",
          ),
        );
        this.currentUser.next(me.data);
      }
    } catch {
      this.clearLocal();
    }
  }

  get accessToken() {
    return this.token;
  }

  refreshToken(): Observable<string | null> {
    if (!this.refreshing) {
      this.refreshing = this._http
        .post<{ message: string; data: string | null }>(
          this.apiURL + "/auth/refresh",
          {},
          { withCredentials: true },
        )
        .pipe(
          map((res) => res.data),
          tap((t) => {
            if (t) {
              this.token = t;
            }
          }),
          catchError(() => of(null)),
          finalize(() => {
            this.refreshing = null;
          }),
          shareReplay(1),
        );
    }
    return this.refreshing;
  }

  sessionEnded() {
    this.clearLocal();
  }

  mySessions() {
    return this._http.get<{ message: string; data: ISession[] }>(
      this.apiURL + "/auth/sessions",
    );
  }

  closeSession(id: string) {
    return this._http.delete<{ message: string }>(
      this.apiURL + "/auth/sessions/" + id,
    );
  }

  logoutAll() {
    this.markRevocationOwed();
    this._http
      .post<{ message: string }>(
        this.apiURL + "/auth/logout-all",
        {},
        { withCredentials: true },
      )
      .subscribe({
        next: () => {
          this.clearRevocationOwed();
          this.clearLocal();
          this.noticeSource.next("You are logged out on every device.");
        },
        error: () => {
          this.noticeSource.next(
            "You are logged out on this device. The other devices could not be closed yet, so it will be tried again the next time the site loads.",
          );
        },
      });
    return of({ message: "local logout done" });
  }

  logout() {
    this.markRevocationOwed();
    this.clearLocal();
    this.noticeSource.next("");
    this._http
      .post(this.apiURL + "/auth/logout", {}, { withCredentials: true })
      .subscribe({
        next: () => {
          this.clearRevocationOwed();
        },
        error: () => {
          this.noticeSource.next(
            "You are logged out on this device. The server could not be told, so the session will be closed the next time the site loads.",
          );
        },
      });
  }

  /** The password changed: the old session is not ours any more. */
  forgetSession() {
    this.clearLocal();
  }

  private clearLocal() {
    this.token = "";
    this.currentUser.next(null);
  }
}
