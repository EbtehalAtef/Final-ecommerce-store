import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { IProduct } from "../../../core/models/product.model";
import { AuthService } from "../../../core/services/auth-service";
import { CartService } from "../../../core/services/cart-service";
import { WishlistService } from "../../../core/services/wishlist-service";
import { ProductCard } from "../../products/product-card/product-card";
import { Pager } from "../../../shared/pager/pager";
import { TPipe } from "../../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, RouterLink, ProductCard, Pager],
  selector: "app-wishlist",
  templateUrl: "./wishlist.html",
})
export class Wishlist implements OnInit, OnDestroy {
  productsList: IProduct[] = [];
  message = "";
  messageKind: "ok" | "bad" = "ok";
  page = 1;
  pages = 1;
  listState: "loading" | "ready" | "failed" = "loading";
  listError = "";
  customerNote = "";
  auth = inject(AuthService);
  private _wishlist = inject(WishlistService);
  private _cart = inject(CartService);
  private _cdr = inject(ChangeDetectorRef);
  private lastIds: string | null = null;
  private _sub?: Subscription;

  ngOnInit(): void {
    this._sub = this._wishlist.getIds().subscribe((ids) => {
      const key = ids.join(",");
      if (key !== this.lastIds) {
        this.lastIds = key;
        this.load();
      }
    });
  }

  ngOnDestroy(): void {
    this._sub?.unsubscribe();
  }

  load() {
    if (!this.auth.isLoggedIn) {
      return;
    }
    if (this.listState != "ready") {
      this.listState = "loading";
    }
    this.listError = "";
    this._wishlist.getList(this.page).subscribe({
      next: (res) => {
        this.productsList = res.data;
        this.pages = res.pages ?? 1;
        this.listState = "ready";
        if (this.page > this.pages) {
          this.page = this.pages;
          this.load();
          return;
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        if (err.status === 403) {
          this.productsList = [];
          this.customerNote =
            "The wishlist is for customers only. You are logged in as an admin, so there is nothing to show here.";
          this.listState = "ready";
        } else {
          this.listError =
            err.error?.error ||
            "could not load your wishlist now. Try again in a moment.";
          this.listState = "failed";
        }
        this._cdr.detectChanges();
      },
    });
  }

  changePage(n: number) {
    this.page = n;
    this.load();
  }

  addToCart(product: IProduct) {
    this._cart.add(product._id, product.price, (error) => {
      this.message = error ? error : product.name + " added to cart";
      this.messageKind = error ? "bad" : "ok";
      this._cdr.detectChanges();
    });
  }
}
