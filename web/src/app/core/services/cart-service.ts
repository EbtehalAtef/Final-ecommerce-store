import { inject, Service } from "@angular/core";
import { AuthService } from "./auth-service";
import { GuestCartService } from "./guest-cart-service";
import { ShopService } from "./shop-service";

@Service()
export class CartService {
  private _auth = inject(AuthService);
  private _guestCart = inject(GuestCartService);
  private _shop = inject(ShopService);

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
    if (this._auth.isLoggedIn) {
      this._shop.addItem(productId, variant?.variantId || "").subscribe({
        next: () => {
          done("");
        },
        error: (err) => {
          done(err.error?.error || "could not add");
        },
      });
    } else {
      this._guestCart.addItem(productId, price, variant);
      done("");
    }
  }
}
