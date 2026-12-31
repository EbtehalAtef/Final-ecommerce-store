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

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const raw = this.buildTitle(snapshot) || "";
    this._title.setTitle(composeTitle(raw, this.brand(), this.lang()));
  }

  private brand(): string {
    try {
      const content = this._injector.get(ContentService);
      content.getStoreData().subscribe({
        next: (store) => {
          this._brand = (store && store.storeName) || this._brand;
        },
      });
      return this._brand;
    } catch {
      return this._brand;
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
