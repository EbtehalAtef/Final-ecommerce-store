import { inject, Service } from "@angular/core";
import { Router } from "@angular/router";
import { AuthService } from "./auth-service";
import { ShopService } from "./shop-service";

@Service()
export class CartService {
  private _auth = inject(AuthService);
  private _shop = inject(ShopService);
  private _router = inject(Router);

  add(
    productId: string,
    price: number,
    done: (error: string) => void,
    variant?: { variantId?: string; size?: string; color?: string },
  ) {
    if (this._auth.isAdmin) {
      done("The cart is for customers only.");
      return;
    }
    if (!this._auth.isLoggedIn) {
      // The cart belongs to an account, so a guest goes to login and comes back
      // to this same page afterwards. Nothing is added on the way.
      this._router.navigate(["/login"], {
        queryParams: { returnUrl: this._router.url },
      });
      return;
    }
    this._shop.addItem(productId, variant?.variantId || "").subscribe({
      next: () => {
        done("");
      },
      error: (err) => {
        done(err.error?.error || "could not add");
      },
    });
  }
}
