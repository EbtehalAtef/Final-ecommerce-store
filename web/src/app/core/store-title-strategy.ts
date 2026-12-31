import { Injectable, inject } from "@angular/core";
import { TitleStrategy, RouterStateSnapshot } from "@angular/router";
import { SeoService } from "./seo-service";

/**
 * The one place that turns a route's title into the tab title. Routes carry a
 * plain English label ("Products - Store", "Orders - Admin"); SeoService adds
 * the store name from the settings and the page language.
 */
@Injectable({ providedIn: "root" })
export class StoreTitleStrategy extends TitleStrategy {
  private _seo = inject(SeoService);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this._seo.useRouteTitle(this.buildTitle(snapshot) || "");
  }
}
