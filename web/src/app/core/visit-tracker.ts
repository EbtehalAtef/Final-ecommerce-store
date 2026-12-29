import { Injectable, inject } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { NavigationEnd, Router } from "@angular/router";
import { filter } from "rxjs";
import { environment } from "../../environments/environment";

// Counts the visits inside the store itself, and puts her Google tags on the
// page when she has added them in the admin settings.
@Injectable({ providedIn: "root" })
export class VisitTracker {
  private _http = inject(HttpClient);
  private _router = inject(Router);
  private started = false;
  private lastPath = "";

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    this.loadTags();
    this._router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event) => {
        const path = (event as NavigationEnd).urlAfterRedirects || "/";
        this.count(path);
      });
  }

  private count(path: string) {
    const clean = path.split("?")[0].split("#")[0] || "/";
    if (clean.startsWith("/admin") || clean == this.lastPath) {
      return;
    }
    this.lastPath = clean;
    this._http
      .post(environment.apiURL + "/analytics/hit", { path: clean })
      .subscribe({ error: () => {} });
  }

  private loadTags() {
    this._http
      .get<{
        data: { measurementId: string; searchConsoleCode: string };
      }>(environment.apiURL + "/analytics/tracking")
      .subscribe({
        next: (res) => {
          const id = res.data?.measurementId || "";
          const code = res.data?.searchConsoleCode || "";
          if (code) {
            this.addMeta("google-site-verification", code);
          }
          if (id) {
            this.addAnalytics(id);
          }
        },
        error: () => {},
      });
  }

  private addMeta(name: string, content: string) {
    if (document.head.querySelector('meta[name="' + name + '"]')) {
      return;
    }
    const tag = document.createElement("meta");
    tag.setAttribute("name", name);
    tag.setAttribute("content", content);
    document.head.appendChild(tag);
  }

  private addAnalytics(id: string) {
    if (document.getElementById("ga-tag")) {
      return;
    }
    const script = document.createElement("script");
    script.id = "ga-tag";
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.appendChild(script);
    const inline = document.createElement("script");
    inline.id = "ga-init";
    inline.text = [
      "window.dataLayer = window.dataLayer || [];",
      "function gtag(){dataLayer.push(arguments);}",
      "gtag('js', new Date());",
      "gtag('config', '" + id + "');",
    ].join("\n");
    document.head.appendChild(inline);
  }
}
