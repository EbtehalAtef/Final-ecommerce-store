import { Service } from "@angular/core";
import { IGuestCartItem } from "../models/cart.model";

@Service()
export class GuestCartService {
  private key = "guestCart";

  getItems(): IGuestCartItem[] {
    const text = localStorage.getItem(this.key);
    if (!text) {
      return [];
    }
    try {
      const data = JSON.parse(text);
      if (!Array.isArray(data)) {
        return [];
      }
      return data.filter(
        (i) =>
          i &&
          typeof i.productId === "string" &&
          Number.isInteger(i.quantity) &&
          i.quantity >= 1 &&
          typeof i.price === "number" &&
          i.price >= 0,
      );
    } catch (err) {
      return [];
    }
  }

  private saveItems(items: IGuestCartItem[]) {
    localStorage.setItem(this.key, JSON.stringify(items));
  }

  private sameRow(item: IGuestCartItem, productId: string, variantId?: string) {
    return (
      item.productId == productId && (item.variantId || "") == (variantId || "")
    );
  }

  addItem(
    productId: string,
    price: number,
    variant?: { variantId?: string; size?: string; color?: string },
  ) {
    const items = this.getItems();
    const variantId = variant?.variantId || "";
    const found = items.find((i) => this.sameRow(i, productId, variantId));
    if (found) {
      found.quantity = found.quantity + 1;
    } else {
      items.push({
        productId,
        variantId,
        size: variant?.size || "",
        color: variant?.color || "",
        quantity: 1,
        price,
      });
    }
    this.saveItems(items);
  }

  setQuantity(productId: string, quantity: number, variantId?: string) {
    const items = this.getItems();
    const found = items.find((i) => this.sameRow(i, productId, variantId));
    if (found && quantity >= 1) {
      found.quantity = quantity;
      this.saveItems(items);
    }
  }

  setPrice(productId: string, price: number, variantId?: string) {
    const items = this.getItems();
    const found = items.find((i) => this.sameRow(i, productId, variantId));
    if (found) {
      found.price = price;
      this.saveItems(items);
    }
  }

  deleteItem(productId: string, variantId?: string) {
    this.saveItems(
      this.getItems().filter((i) => !this.sameRow(i, productId, variantId)),
    );
  }

  clear() {
    localStorage.removeItem(this.key);
  }

  count() {
    let total = 0;
    for (const item of this.getItems()) {
      total = total + item.quantity;
    }
    return total;
  }
}
