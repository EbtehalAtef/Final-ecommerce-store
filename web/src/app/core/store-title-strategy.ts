import { Injectable, Injector, inject } from "@angular/core";
import { Title } from "@angular/platform-browser";
import { TitleStrategy, RouterStateSnapshot } from "@angular/router";
import { composeTitle } from "./title-format";
import { ContentService } from "./services/content-service";
import { I18nService } from "./i18n/i18n.service";

/**
 * The one place that turns a route's title into the tab title. It resolves the
 * store name and the language through the injector rather than in its own
 * constructor: the router builds this service while it is still being created,
 * and asking for anything that reaches back to the router would close a cycle.
 */
@Injectable({ providedIn: "root" })
export class StoreTitleStrategy extends TitleStrategy {
  private _title = inject(Title);
  private _injector = inject(Injector);
  private _brand = "Moda Store";
  private _last: RouterStateSnapshot | null = null;
  private _watching = false;

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this._last = snapshot;
    this.watchStore();
    this.apply();
  }

  private apply(): void {
    if (!this._last) {
      return;
    }
    const raw = this.buildTitle(this._last) || "";
    this._title.setTitle(composeTitle(raw, this._brand, this.lang()));
  }

  /**
   * The settings arrive after the first route, so the title is written again
   * with the real store name the moment it lands - a hard load included.
   */
  private watchStore(): void {
    if (this._watching) {
      return;
    }
    this._watching = true;
    try {
      const content = this._injector.get(ContentService);
      content.getStoreData().subscribe({
        next: (store) => {
          const name = (store && store.storeName) || "";
          if (name && name != this._brand) {
            this._brand = name;
            this.apply();
          }
        },
      });
      // a page that never asks for the settings would keep the seeded name
      content.refreshStore();
    } catch {
      this._watching = false;
    }
  }

  private lang(): string {
    try {
      return this._injector.get(I18nService).lang();
    } catch {
      return "en";
    }
  }
}
