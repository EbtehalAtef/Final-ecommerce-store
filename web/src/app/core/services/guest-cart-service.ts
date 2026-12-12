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

  addItem(productId: string, price: number) {
    const items = this.getItems();
    const found = items.find((i) => i.productId == productId);
    if (found) {
      found.quantity = found.quantity + 1;
    } else {
      items.push({ productId, quantity: 1, price });
    }
    this.saveItems(items);
  }

  setQuantity(productId: string, quantity: number) {
    const items = this.getItems();
    const found = items.find((i) => i.productId == productId);
    if (found && quantity >= 1) {
      found.quantity = quantity;
      this.saveItems(items);
    }
  }

  setPrice(productId: string, price: number) {
    const items = this.getItems();
    const found = items.find((i) => i.productId == productId);
    if (found) {
      found.price = price;
      this.saveItems(items);
    }
  }

  deleteItem(productId: string) {
    this.saveItems(this.getItems().filter((i) => i.productId != productId));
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
