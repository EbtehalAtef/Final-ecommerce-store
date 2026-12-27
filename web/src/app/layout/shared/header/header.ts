import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
} from "@angular/router";
import { Subscription, filter } from "rxjs";
import { NotificationService } from "../../../core/services/notification-service";
import { AuthService } from "../../../core/services/auth-service";
import { IUser } from "../../../core/models/user.model";
import { ContentService } from "../../../core/services/content-service";
import { CategoryService } from "../../../core/services/category-service";
import { GuestCartService } from "../../../core/services/guest-cart-service";
import { ICategory } from "../../../core/models/category.model";
import { IStore } from "../../../core/models/content.model";
import { environment } from "../../../../environments/environment";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink, RouterLinkActive],
  selector: "app-header",
  styleUrl: "./header.css",
  templateUrl: "./header.html",
})
export class Header implements OnInit, OnDestroy {
  user: IUser | null = null;
  unread = 0;
  store: IStore = {
    logo: "",
    storeName: "Store",
    contactEmail: "",
    contactPhone: "",
    contactAddress: "",
    heroTitle: "",
    heroText: "",
    heroImage: "",
    heroImageSummer: "",
    heroImageWinter: "",
  };
  staticURL = environment.filesURL;
  logoBroken = "";
  categoriesList: ICategory[] = [];
  cartCount = 0;
  menuOpen = false;
  notice = "";
  private _auth = inject(AuthService);
  private _notifications = inject(NotificationService);
  private _content = inject(ContentService);
  private _categories = inject(CategoryService);
  private _guestCart = inject(GuestCartService);
  private _router = inject(Router);
  private _cdr = inject(ChangeDetectorRef);
  private subscriptions = new Subscription();

  ngOnInit(): void {
    this.subscriptions.add(
      this._content.getStoreData().subscribe((s) => {
        this.store = s;
        this._cdr.detectChanges();
      }),
    );
    this._content.refreshStore();
    this.refreshCartCount();
    this._categories.getAllCategories().subscribe({
      next: (res) => {
        this.categoriesList = res.data;
        this._cdr.detectChanges();
      },
      error: () => {
        this.categoriesList = [];
      },
    });
    this.subscriptions.add(
      this._notifications.getUnread().subscribe((n) => {
        this.unread = n;
        this._cdr.detectChanges();
      }),
    );
    this.subscriptions.add(
      this._router.events
        .pipe(filter((e) => e instanceof NavigationEnd))
        .subscribe(() => {
          this.menuOpen = false;
          this._notifications.refresh();
          this.refreshCartCount();
        }),
    );
    this.subscriptions.add(
      this._auth.notice.subscribe((text) => {
        this.notice = text;
        this._cdr.detectChanges();
      }),
    );
    this.subscriptions.add(
      this._auth.getUser().subscribe((u) => {
        this.user = u;
        this._notifications.refresh();
        this._cdr.detectChanges();
      }),
    );
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  refreshCartCount() {
    this.cartCount = this._guestCart
      .getItems()
      .reduce((sum, item) => sum + item.quantity, 0);
  }

  get navCategories(): ICategory[] {
    return this.categoriesList
      .filter((c) => !c.parent && c.isVisible !== false)
      .slice(0, 3);
  }

  toggleMenu() {
    this.menuOpen = !this.menuOpen;
    this._cdr.detectChanges();
  }

  logout() {
    this._auth.logout();
  }

  dismissNotice() {
    this._auth.clearNotice();
  }
}
