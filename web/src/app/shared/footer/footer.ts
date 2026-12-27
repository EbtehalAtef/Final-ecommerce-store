import { Component, inject, OnDestroy, OnInit, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { ContentService } from "../../core/services/content-service";
import { ISocial, IStore } from "../../core/models/content.model";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink],
  selector: "app-footer",
  styleUrl: "./footer.css",
  templateUrl: "./footer.html",
})
export class Footer implements OnInit, OnDestroy {
  socialList = signal<ISocial[]>([]);
  store = signal<IStore>({
    logo: "",
    storeName: "Store",
    contactEmail: "",
    contactPhone: "",
    contactAddress: "",
    heroTitle: "",
    heroText: "",
    heroImage: "",
  });
  private _contentService = inject(ContentService);
  private subscriptions = new Subscription();

  ngOnInit(): void {
    this.subscriptions.add(
      this._contentService
        .getSocialList()
        .subscribe((list) => this.socialList.set(list)),
    );
    this.subscriptions.add(
      this._contentService
        .getStoreData()
        .subscribe((store) => this.store.set(store)),
    );
    this._contentService.refreshSocials();
    this._contentService.refreshStore();
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }
}
