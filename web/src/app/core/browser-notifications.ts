import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Router } from "@angular/router";
import { environment } from "../../environments/environment";
import { AuthService } from "./services/auth-service";

interface INote {
  _id: string;
  title: string;
  body: string;
  link: string;
  createdAt: string;
}

// Shows the customer's own store notifications as browser notifications while
// the store is open. No push server: the page asks for the newest ones now and
// then, and only shows what arrived after the last time.
@Injectable({ providedIn: "root" })
export class BrowserNotifications {
  private _http = inject(HttpClient);
  private _router = inject(Router);
  private _auth = inject(AuthService);
  private key = "browserNotesSeenAt";
  private timer: ReturnType<typeof setInterval> | null = null;
  private started = false;

  supported() {
    return typeof window !== "undefined" && "Notification" in window;
  }

  permission(): NotificationPermission | "unsupported" {
    return this.supported() ? Notification.permission : "unsupported";
  }

  ask(): Promise<NotificationPermission | "unsupported"> {
    if (!this.supported()) {
      return Promise.resolve("unsupported");
    }
    return Notification.requestPermission();
  }

  start() {
    if (!this.supported() || this.started) {
      return;
    }
    this.started = true;
    this.timer = setInterval(() => this.check(), 60 * 1000);
    window.addEventListener("focus", () => this.check());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        this.check();
      }
    });
    this.check();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.started = false;
  }

  check() {
    if (
      !this.supported() ||
      Notification.permission !== "granted" ||
      !this._auth.isLoggedIn
    ) {
      return;
    }
    this._http
      .get<{ data: INote[] }>(environment.apiURL + "/notification?limit=5")
      .subscribe({
        next: (res) => {
          const list = res.data || [];
          const seen = localStorage.getItem(this.key) || "";
          if (!seen) {
            // first time: remember where we are, do not fire old ones
            if (list.length) {
              localStorage.setItem(this.key, list[0].createdAt);
            }
            return;
          }
          const fresh = list.filter((one) => one.createdAt > seen).reverse();
          if (fresh.length === 0) {
            return;
          }
          for (const one of fresh) {
            this.show(one);
          }
          localStorage.setItem(this.key, list[0].createdAt);
        },
        error: () => {},
      });
  }

  private show(one: INote) {
    const note = new Notification(one.title, {
      body: one.body || "",
      tag: one._id,
    });
    note.onclick = () => {
      window.focus();
      if (one.link) {
        this._router.navigateByUrl(one.link);
      }
    };
  }
}
