import { environment } from "../../../environments/environment";
import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
import { ProductAPIService } from "../../core/services/product-apiservice";
import { GuestCartService } from "../../core/services/guest-cart-service";
import { AuthService } from "../../core/services/auth-service";
import { ShopService } from "../../core/services/shop-service";
import { ICartRow, ICouponQuote } from "../../core/models/cart.model";
import { IAddress, IOrder, addressText } from "../../core/models/user.model";
import { phoneProblem } from "../../core/validators/phone";
import { TPipe } from "../../core/i18n/t.pipe";
import { HttpClient } from "@angular/common/http";

@Component({
  imports: [TPipe, RouterLink, ReactiveFormsModule, FormsModule],
  selector: "app-cart",
  styleUrl: "./cart.css",
  templateUrl: "./cart.html",
})
export class Cart implements OnInit {
  rowsList: ICartRow[] = [];
  savedList: ICartRow[] = [];
  addressesList: IAddress[] = [];
  text = addressText;
  hasPriceChanges = false;
  taxRate = 0;
  placing = false;
  private readonly keyName = "checkoutKey";
  staticURL = environment.filesURL;
  error = "";
  customerNote = "";
  newOrder: IOrder | null = null;
  quote: ICouponQuote | null = null;
  appliedCode = "";
  couponMessage = "";
  applyingCoupon = false;
  cartState: "loading" | "ready" | "failed" = "loading";
  cartError = "";
  addressState: "loading" | "ready" | "failed" = "loading";
  addressError = "";
  busyIds: string[] = [];

  couponForm = new FormGroup({
    code: new FormControl(""),
  });

  cardPayment = false;
  cardMode = "";
  walletPayment = false;
  walletNumbers = { vodafone: "", instapay: "", note: "" };

  shipping: {
    fee: number;
    etaFrom: number;
    etaTo: number;
    zone: string;
    known: boolean;
    free: boolean;
    weightKg?: number;
    weightExtra?: number;
    available?: boolean;
    message?: string;
    outsideEgypt?: boolean;
    country?: string;
  } | null = null;
  paymentChoice = "cod";

  orderNote = "";
  minOrder = 0;
  giftMessage = "";
  guestForm = new FormGroup({
    name: new FormControl(""),
    email: new FormControl(""),
    phone: new FormControl(""),
    country: new FormControl("Egypt"),
    governorate: new FormControl(""),
    area: new FormControl(""),
    street: new FormControl(""),
    floor: new FormControl(""),
  });
  guestGovernorates: string[] = [];
  guestZones: {
    governorate: string;
    fee: number;
    etaFrom: number;
    etaTo: number;
  }[] = [];
  guestFreeOver = 0;
  guestWeight = { isActive: false, includedKg: 0, perKg: 0, maxFee: 0 };
  guestCountries: {
    country: string;
    fee: number;
    etaFrom: number;
    etaTo: number;
  }[] = [];
  loyalty = {
    isActive: false,
    pointsPer100: 0,
    valuePerPoint: 0,
    minRedeem: 0,
  };
  pointsToUse = 0;
  giftCardCode = "";
  giftCardBalance = 0;
  giftCardMsg = "";
  giftCardBusy = false;
  guestPlacing = false;
  guestError = "";
  guestDoneId = "";
  guestRetried = false;

  checkoutForm = new FormGroup({
    addressId: new FormControl(""),
    phone: new FormControl(""),
    walletType: new FormControl("vodafone"),
    walletReference: new FormControl(""),
  });

  private _productService = inject(ProductAPIService);
  private _guestCart = inject(GuestCartService);
  private _shop = inject(ShopService);
  private _cdr = inject(ChangeDetectorRef);
  private _http = inject(HttpClient);
  auth = inject(AuthService);

  fillPhone() {
    const chosen = this.addressesList.find(
      (a) => a._id == this.checkoutForm.value.addressId,
    );
    this.checkoutForm.patchValue({
      phone: chosen?.phone || this.auth.user?.phone || "",
    });
  }

  ngOnInit(): void {
    this.loadMinOrder();
    this.loadPaymentConfig();
    this.loadLoyalty();
    this.loadCart();
    if (this.auth.isLoggedIn) {
      this.loadAddresses();
    } else {
      this.loadGuestGovernorates();
      this.loadTaxForGuest();
    }
    this.guestForm.controls.governorate.valueChanges.subscribe(() => {
      this._cdr.detectChanges();
    });
    this.checkoutForm.controls.addressId.valueChanges.subscribe(() => {
      this.fillPhone();
      this.loadShipping();
    });
  }

  // The kilos in the cart, so the shipping can grow with the weight.
  get totalWeightKg() {
    const grams = this.rowsList
      .filter((r) => !r.isUnavailable)
      .reduce(
        (sum, r) => sum + Number(r.weight || 0) * Number(r.quantity || 0),
        0,
      );
    return Math.round(grams / 100) / 10;
  }

  get weightExtra() {
    return Number(this.shipping?.weightExtra || 0);
  }

  loadShipping() {
    const chosen = this.addressesList.find(
      (a) => a._id == this.checkoutForm.value.addressId,
    );
    if (!this.auth.isLoggedIn || !chosen) {
      this.shipping = null;
      return;
    }
    this._shop
      .shippingQuote(
        chosen.governorate,
        this.total,
        this.totalWeightKg,
        chosen.country || "",
      )
      .subscribe({
        next: (res) => {
          this.shipping = res.data;
          this._cdr.detectChanges();
        },
        error: () => {
          this.shipping = null;
          this._cdr.detectChanges();
        },
      });
  }

  get shippingFee() {
    if (this.shipping) {
      return this.shipping.fee;
    }
    return this.guestQuote ? this.guestQuote.fee : 0;
  }

  loadMinOrder() {
    this._http
      .get<{ data: { amount: number } }>(
        environment.apiURL + "/setting/min-order",
      )
      .subscribe({
        next: (res) => {
          this.minOrder = Number(res.data.amount) || 0;
          this._cdr.detectChanges();
        },
        error: () => {
          this.minOrder = 0;
        },
      });
  }

  loadLoyalty() {
    this._shop.loyaltySettings().subscribe({
      next: (res) => {
        this.loyalty = res.data;
        this._cdr.detectChanges();
      },
      error: () => {
        this.loyalty.isActive = false;
      },
    });
  }

  get myPoints() {
    return Number(this.auth.user?.points || 0);
  }

  get canUsePoints() {
    return (
      this.auth.isLoggedIn &&
      !this.auth.isAdmin &&
      this.loyalty.isActive &&
      this.myPoints >= this.loyalty.minRedeem
    );
  }

  get maxPointsForOrder() {
    if (!this.loyalty.isActive || this.loyalty.valuePerPoint <= 0) {
      return 0;
    }
    const base = this.quote ? this.quote.finalTotal : this.grandTotal;
    const room = base + this.shippingFee;
    return Math.min(
      this.myPoints,
      Math.floor(room / this.loyalty.valuePerPoint),
    );
  }

  get giftCardAmount() {
    if (!this.giftCardCode || this.giftCardBalance <= 0) {
      return 0;
    }
    const base =
      (this.quote ? this.quote.finalTotal : this.grandTotal) +
      this.shippingFee -
      this.pointsDiscount;
    return Math.max(0, Math.min(this.giftCardBalance, base));
  }

  setGiftCardCode(event: Event) {
    this.giftCardCode = (event.target as HTMLInputElement).value;
  }

  applyGiftCard() {
    if (this.giftCardBusy) {
      return;
    }
    const code = String(this.giftCardCode || "")
      .trim()
      .toUpperCase();
    if (!code) {
      this.giftCardMsg = "Write the gift card code first.";
      return;
    }
    this.giftCardBusy = true;
    this.giftCardMsg = "";
    this._shop.giftCardBalance(code).subscribe({
      next: (res) => {
        this.giftCardBusy = false;
        this.giftCardCode = res.data.code;
        this.giftCardBalance = res.data.balance;
        this.giftCardMsg = "";
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.giftCardBusy = false;
        this.giftCardBalance = 0;
        this.giftCardMsg = err.error?.error || "could not use this card";
        this._cdr.detectChanges();
      },
    });
  }

  clearGiftCard() {
    this.giftCardCode = "";
    this.giftCardBalance = 0;
    this.giftCardMsg = "";
    this._cdr.detectChanges();
  }

  get pointsDiscount() {
    if (!this.loyalty.isActive || this.pointsToUse <= 0) {
      return 0;
    }
    const value =
      Math.round(this.pointsToUse * this.loyalty.valuePerPoint * 100) / 100;
    const base =
      (this.quote ? this.quote.finalTotal : this.grandTotal) + this.shippingFee;
    return Math.min(value, base);
  }

  setPoints(event: Event) {
    const raw = Number((event.target as HTMLInputElement).value || 0);
    this.pointsToUse = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    this._cdr.detectChanges();
  }

  useAllPoints() {
    this.pointsToUse = this.maxPointsForOrder;
    this._cdr.detectChanges();
  }

  loadTaxForGuest() {
    this._http
      .get<{ data: { taxRate: number | null } }>(
        environment.apiURL + "/setting/tax",
      )
      .subscribe({
        next: (res) => {
          this.taxRate = Number(res.data.taxRate) || 0;
          this._cdr.detectChanges();
        },
        error: () => {
          this.taxRate = 0;
        },
      });
  }

  loadGuestGovernorates() {
    this._shop.shippingSettings().subscribe({
      next: (res) => {
        this.guestZones = res.data.zones.map((z) => ({
          governorate: z.governorate,
          fee: z.fee,
          etaFrom: z.etaFrom,
          etaTo: z.etaTo,
        }));
        this.guestGovernorates = res.data.zones.map((z) => z.governorate);
        this.guestFreeOver = Number(res.data.freeOver) || 0;
        this.guestWeight = res.data.weight || {
          isActive: false,
          includedKg: 0,
          perKg: 0,
          maxFee: 0,
        };
        const intl = res.data.international;
        this.guestCountries =
          intl && intl.isActive
            ? intl.countries.map((c) => ({
                country: c.country,
                fee: c.fee,
                etaFrom: c.etaFrom,
                etaTo: c.etaTo,
              }))
            : [];
        this._cdr.detectChanges();
      },
      error: () => {
        this.guestGovernorates = [];
      },
    });
  }

  get guestCountry() {
    return String(this.guestForm.value.country || "Egypt");
  }

  get guestWeightExtra() {
    const rules = this.guestWeight;
    if (!rules || !rules.isActive) {
      return 0;
    }
    const kg = this.totalWeightKg;
    if (kg <= Number(rules.includedKg || 0)) {
      return 0;
    }
    const extraKilos = Math.ceil(
      Math.round((kg - Number(rules.includedKg || 0)) * 100) / 100,
    );
    let extra = Math.round(extraKilos * Number(rules.perKg || 0) * 100) / 100;
    const cap = Number(rules.maxFee || 0);
    if (cap > 0 && extra > cap) {
      extra = cap;
    }
    return extra;
  }

  get guestQuote(): { fee: number; etaFrom: number; etaTo: number } | null {
    if (this.guestCountry !== "Egypt") {
      const row = this.guestCountries.find(
        (c) => c.country === this.guestCountry,
      );
      if (!row) {
        return null;
      }
      return {
        fee: row.fee + this.guestWeightExtra,
        etaFrom: row.etaFrom,
        etaTo: row.etaTo,
      };
    }
    const governorate = String(this.guestForm.value.governorate || "");
    if (!governorate) {
      return null;
    }
    const zone = this.guestZones.find((z) => z.governorate === governorate);
    if (!zone) {
      return null;
    }
    const free = this.guestFreeOver > 0 && this.total >= this.guestFreeOver;
    return {
      fee: free ? 0 : zone.fee + this.guestWeightExtra,
      etaFrom: zone.etaFrom,
      etaTo: zone.etaTo,
    };
  }

  setGuestWalletReference(event: Event) {
    this.checkoutForm.patchValue({
      walletReference: (event.target as HTMLInputElement).value,
    });
  }

  placeGuestOrder() {
    if (this.guestPlacing) {
      return;
    }
    this.guestError = "";
    const v = this.guestForm.value;
    const missing: string[] = [];
    if (!String(v.name || "").trim()) {
      missing.push("your name");
    }
    if (!String(v.email || "").trim()) {
      missing.push("your email");
    }
    if (!String(v.phone || "").trim()) {
      missing.push("your phone");
    }
    if (!String(v.governorate || "").trim()) {
      missing.push("the governorate");
    }
    if (!String(v.area || "").trim()) {
      missing.push("the area");
    }
    if (!String(v.street || "").trim()) {
      missing.push("the street");
    }
    if (missing.length > 0) {
      this.guestError = "Write " + missing.join(", ") + ".";
      return;
    }
    const phoneIssue = phoneProblem(String(v.phone || ""));
    if (phoneIssue) {
      this.guestError =
        phoneIssue.charAt(0).toUpperCase() + phoneIssue.slice(1) + ".";
      return;
    }
    if (this.paymentChoice == "wallet") {
      if (
        String(this.checkoutForm.value.walletReference || "").trim().length < 4
      ) {
        this.guestError =
          "Write the transfer reference or the number you sent the money from.";
        return;
      }
    }
    this.guestPlacing = true;
    const items = this.rowsList
      .filter((r) => !r.isUnavailable && !r.overStock)
      .map((r) => ({
        productId: r.productId,
        variantId: r.variantId || "",
        quantity: r.quantity,
      }));
    this._shop
      .placeGuestOrder({
        name: String(v.name || ""),
        email: String(v.email || ""),
        phone: String(v.phone || ""),
        country: this.guestCountry,
        governorate: String(v.governorate || ""),
        area: String(v.area || ""),
        street: String(v.street || ""),
        floor: String(v.floor || ""),
        items,
        expectedTotal: this.shownFinal,
        paymentMethod: this.paymentChoice == "wallet" ? "wallet" : "cod",
        walletType: String(this.checkoutForm.value.walletType || ""),
        walletReference: String(this.checkoutForm.value.walletReference || ""),
        couponCode: this.appliedCode || "",
        giftCardCode: this.giftCardCode || undefined,
        note: this.orderNote || undefined,
        giftMessage: this.giftMessage || undefined,
      })
      .subscribe({
        next: (res) => {
          this.guestPlacing = false;
          this.guestDoneId = res.data._id;
          this._guestCart.clear();
          this.rowsList = [];
          this.quote = null;
          this.appliedCode = "";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.guestPlacing = false;
          this.guestError =
            err.error?.error || "could not place the order, try again";
          if (err.error?.data?.currentTotal !== undefined) {
            this.guestError =
              "The total changed to " +
              err.error.data.currentTotal +
              ". Check the cart, then place the order again.";
          }
          this.loadCart();
        },
      });
  }

  get shippingFree() {
    return !!this.shipping && this.shipping.free;
  }

  loadPaymentConfig() {
    this._shop.getPaymentConfig().subscribe({
      next: (res) => {
        this.cardPayment = !!res.data.card;
        this.cardMode = res.data.mode || "";
        this.walletPayment = !!(res.data.wallet && res.data.wallet.enabled);
        this.walletNumbers = res.data.wallet
          ? {
              vodafone: res.data.wallet.vodafone,
              instapay: res.data.wallet.instapay,
              note: res.data.wallet.note,
            }
          : { vodafone: "", instapay: "", note: "" };
        if (this.walletNumbers.vodafone) {
          this.checkoutForm.patchValue({ walletType: "vodafone" });
        } else if (this.walletNumbers.instapay) {
          this.checkoutForm.patchValue({ walletType: "instapay" });
        }
        if (!this.cardPayment && this.paymentChoice == "card") {
          this.paymentChoice = "cod";
        }
        if (!this.walletPayment && this.paymentChoice == "wallet") {
          this.paymentChoice = "cod";
        }
        this._cdr.detectChanges();
      },
      error: () => {
        this.cardPayment = false;
        this.paymentChoice = "cod";
      },
    });
  }

  choosePayment(method: string) {
    if (method === "card" && !this.cardPayment) {
      return;
    }
    if (method === "wallet" && !this.walletPayment) {
      return;
    }
    this.paymentChoice = method;
  }

  loadAddresses() {
    this.addressState = "loading";
    this.addressError = "";
    this._shop.getAddresses().subscribe({
      next: (res) => {
        this.addressesList = res.data;
        const def = res.data.find((a) => a.isDefault);
        this.checkoutForm.patchValue({ addressId: def ? def._id : "" });
        this.fillPhone();
        this.loadShipping();
        this.addressState = "ready";
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.addressesList = [];
        this.addressError =
          err.error?.error ||
          "could not load your addresses now. Try again in a moment.";
        this.addressState = "failed";
        this._cdr.detectChanges();
      },
    });
  }

  rowKey(row: ICartRow) {
    return row.productId + "|" + (row.variantId || "");
  }

  isBusy(key: string) {
    return this.busyIds.includes(key);
  }

  private setBusy(key: string, on: boolean) {
    if (on) {
      if (!this.busyIds.includes(key)) {
        this.busyIds = this.busyIds.concat(key);
      }
      return;
    }
    this.busyIds = this.busyIds.filter((id) => id != key);
  }

  private failLoad(message: string) {
    if (this.rowsList.length == 0) {
      this.cartError = message;
      this.cartState = "failed";
      return;
    }
    this.error = message;
    this.cartState = "ready";
  }

  private restoreQuantity(
    input: HTMLInputElement,
    key: string,
    fallback: number,
  ) {
    const fresh = this.rowsList.find((r) => this.rowKey(r) == key);
    input.value = String(fresh ? fresh.quantity : fallback);
    this._cdr.detectChanges();
  }

  retryCart() {
    this.loadCart();
  }

  loadCart(done?: () => void) {
    if (this.cartState != "ready") {
      this.cartState = "loading";
    }
    this.cartError = "";
    if (this.auth.isLoggedIn) {
      this._shop.getCart().subscribe({
        next: (res) => {
          this.rowsList = res.data.items;
          this.savedList =
            (res.data as unknown as { savedItems?: ICartRow[] }).savedItems ||
            [];
          this.hasPriceChanges = res.data.hasPriceChanges;
          this.taxRate = res.data.taxRate || 0;
          this.customerNote = "";
          this.cartState = "ready";
          this.refreshQuote();
          this.loadShipping();
          this._cdr.detectChanges();
          if (done) {
            done();
          }
        },
        error: (err) => {
          if (err.status === 403) {
            this.rowsList = [];
            this.customerNote =
              "The cart is for customers only. You are logged in as an admin, so there is no cart to show here.";
            this.cartState = "ready";
          } else {
            this.failLoad(
              err.error?.error ||
                "the cart could not be loaded now. Try again in a moment.",
            );
          }
          this._cdr.detectChanges();
          if (done) {
            done();
          }
        },
      });
    } else {
      this.loadGuestCart(done);
    }
  }

  loadGuestCart(done?: () => void) {
    const items = this._guestCart.getItems();
    if (items.length == 0) {
      this.rowsList = [];
      this.cartState = "ready";
      this._cdr.detectChanges();
      if (done) {
        done();
      }
      return;
    }
    this._productService
      .getAllProducts("ids=" + items.map((i) => i.productId).join(","))
      .subscribe({
        next: (res) => {
          const rows: ICartRow[] = [];
          this.hasPriceChanges = false;
          for (const item of items) {
            const myProduct = res.data.find((p) => p._id == item.productId);
            if (!myProduct) {
              rows.push({
                productId: item.productId,
                variantId: item.variantId || "",
                size: item.size || "",
                color: item.color || "",
                variantLabel: [item.size, item.color]
                  .filter(Boolean)
                  .join(" / "),
                name: "Product not available anymore",
                slug: "",
                imgURL: "",
                quantity: item.quantity,
                priceWhenAdded: item.price,
                currentPrice: item.price,
                isPriceChanged: false,
                priceChange: null,
                isUnavailable: true,
              });
              continue;
            }
            const isPriceChanged = myProduct.price != item.price;
            if (isPriceChanged) {
              this.hasPriceChanges = true;
            }
            const variant = (myProduct.variants || []).find(
              (row) => row._id == (item.variantId || ""),
            );
            const lostVariant = !!myProduct.hasVariants && !variant;
            const left = myProduct.hasVariants
              ? variant
                ? Number(variant.stock || 0)
                : 0
              : Number.POSITIVE_INFINITY;
            rows.push({
              productId: item.productId,
              variantId: item.variantId || "",
              size: variant ? variant.size : item.size || "",
              color: variant ? variant.color : item.color || "",
              variantLabel: variant
                ? [variant.size, variant.color].filter(Boolean).join(" / ")
                : [item.size, item.color].filter(Boolean).join(" / "),
              name: myProduct.name,
              slug: myProduct.slug,
              imgURL: myProduct.imgURL,
              weight: Number(myProduct.weight || 0),
              quantity: item.quantity,
              priceWhenAdded: item.price,
              currentPrice: myProduct.price,
              isPriceChanged,
              priceChange: isPriceChanged
                ? myProduct.price > item.price
                  ? "up"
                  : "down"
                : null,
              isUnavailable: !myProduct.isAvailable || lostVariant || left <= 0,
              reason: !myProduct.isAvailable
                ? myProduct.outOfStock
                  ? "stock"
                  : "hidden"
                : lostVariant
                  ? "variant"
                  : left <= 0
                    ? "stock"
                    : null,
              stockLeft: left > 0 && left <= 3 ? left : null,
              overStock:
                myProduct.isAvailable && !lostVariant && item.quantity > left,
            });
          }
          this.rowsList = rows;
          this.cartState = "ready";
          this._cdr.detectChanges();
          if (done) {
            done();
          }
        },
        error: (err) => {
          this.failLoad(
            err.error?.error ||
              "could not load the products of your cart. The pieces are still saved in this browser. Try again in a moment.",
          );
          this._cdr.detectChanges();
          if (done) {
            done();
          }
        },
      });
  }

  changeQuantity(row: ICartRow, event: Event) {
    const input = event.target as HTMLInputElement;
    const quantity = Number(input.value);
    const key = this.rowKey(row);
    if (this.isBusy(key)) {
      return;
    }
    if (this.auth.isLoggedIn) {
      this.setBusy(key, true);
      this._shop.setQuantity(row.productId, quantity, row.variantId).subscribe({
        next: () => {
          this.setBusy(key, false);
          this.loadCart();
        },
        error: (err) => {
          this.setBusy(key, false);
          this.error = err.error?.error || "could not change the quantity";
          this.loadCart(() => this.restoreQuantity(input, key, row.quantity));
        },
      });
    } else {
      this._guestCart.setQuantity(row.productId, quantity, row.variantId);
      this.loadCart(() => this.restoreQuantity(input, key, row.quantity));
    }
  }

  acceptPrice(row: ICartRow) {
    const key = this.rowKey(row);
    if (this.isBusy(key)) {
      return;
    }
    if (this.auth.isLoggedIn) {
      this.setBusy(key, true);
      this._shop.acceptPrices(row.productId, row.variantId).subscribe({
        next: () => {
          this.setBusy(key, false);
          this.loadCart();
        },
        error: (err) => {
          this.setBusy(key, false);
          this.error = err.error?.error || "could not take the new price";
          this._cdr.detectChanges();
        },
      });
    } else {
      this._guestCart.setPrice(row.productId, row.currentPrice, row.variantId);
      this.loadCart();
    }
  }

  keepForLater(row: ICartRow) {
    if (!this.auth.isLoggedIn) {
      this.error =
        "Keep for later works when you are logged in, so the pieces stay in your cart on every device.";
      return;
    }
    const key = this.rowKey(row);
    if (this.isBusy(key)) {
      return;
    }
    this.setBusy(key, true);
    this._shop.saveForLater(row.productId, true, row.variantId).subscribe({
      next: () => {
        this.setBusy(key, false);
        this.loadCart();
      },
      error: (err) => {
        this.setBusy(key, false);
        this.error = err.error?.error || "could not keep this piece for later";
        this._cdr.detectChanges();
      },
    });
  }

  moveBack(row: ICartRow) {
    const key = this.rowKey(row);
    if (this.isBusy(key)) {
      return;
    }
    this.setBusy(key, true);
    this._shop.saveForLater(row.productId, false, row.variantId).subscribe({
      next: () => {
        this.setBusy(key, false);
        this.loadCart();
      },
      error: (err) => {
        this.setBusy(key, false);
        this.error = err.error?.error || "could not move it back to the cart";
        this._cdr.detectChanges();
      },
    });
  }

  deleteItem(row: ICartRow) {
    const key = this.rowKey(row);
    if (this.isBusy(key)) {
      return;
    }
    if (this.auth.isLoggedIn) {
      this.setBusy(key, true);
      this._shop.deleteItem(row.productId, row.variantId).subscribe({
        next: () => {
          this.setBusy(key, false);
          this.loadCart();
        },
        error: (err) => {
          this.setBusy(key, false);
          this.error =
            err.error?.error || "could not remove this piece from the cart";
          this.loadCart();
        },
      });
    } else {
      this._guestCart.deleteItem(row.productId, row.variantId);
      this.loadCart();
    }
  }

  checkout() {
    this.error = "";
    const v = this.checkoutForm.value;
    if (!v.addressId || !v.phone) {
      this.error = "Choose an address and write your phone number";
      return;
    }
    const phoneIssue = phoneProblem(v.phone);
    if (phoneIssue) {
      this.error =
        phoneIssue.charAt(0).toUpperCase() + phoneIssue.slice(1) + ".";
      return;
    }
    if (this.paymentChoice == "wallet") {
      const w = this.checkoutForm.value;
      const ref = String(w.walletReference || "").trim();
      if (ref.length < 4) {
        this.error =
          "Write the transfer reference or the number you sent the money from.";
        return;
      }
      if (!w.walletType) {
        this.error = "Choose the wallet you sent the money to.";
        return;
      }
    }
    if (this.placing) {
      return;
    }
    this.placing = true;
    const checkoutKey = this.keyForCheckout(
      v.addressId + "|" + this.shownFinal,
    );
    this._shop
      .placeOrder(
        v.addressId,
        v.phone,
        this.shownFinal,
        checkoutKey,
        this.appliedCode,
        this.paymentChoice,
        {
          walletType: String(this.checkoutForm.value.walletType || ""),
          walletReference: String(
            this.checkoutForm.value.walletReference || "",
          ),
        },
        this.pointsToUse,
        {
          note: this.orderNote,
          giftMessage: this.giftMessage,
          giftCardCode: this.giftCardCode,
        },
      )
      .subscribe({
        next: (res) => {
          this.placing = false;
          sessionStorage.removeItem(this.keyName);
          this.newOrder = res.data;
          if (res.data.payment?.method == "card") {
            this.goToPayment(res.data._id);
            return;
          }
          this.rowsList = [];
          this.quote = null;
          this.appliedCode = "";
          this.couponMessage = "";
          this.couponForm.patchValue({ code: "" });
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.placing = false;
          if (err.status === 400 || err.status === 409) {
            sessionStorage.removeItem(this.keyName);
          }
          this.error = err.error?.error || "order failed";
          if (err.error?.data?.currentTotal !== undefined) {
            this.error =
              "The total changed to " +
              err.error.data.currentTotal +
              ". Check the cart, then place the order again.";
          }
          this.loadCart();
        },
      });
  }

  private goToPayment(orderId: string) {
    this._shop.startPayment(orderId).subscribe({
      next: (res) => {
        window.location.href = res.data.paymentUrl;
      },
      error: (err) => {
        this.placing = false;
        this.error =
          err.error?.error ||
          "the order is saved but the payment page could not be opened. You can pay it from My orders.";
        this._cdr.detectChanges();
      },
    });
  }

  private keyForCheckout(fingerprint: string) {
    const saved = sessionStorage.getItem(this.keyName);
    if (saved) {
      const parts = saved.split("|");
      if (
        parts.length > 1 &&
        parts[0] &&
        parts.slice(1).join("|") === fingerprint
      ) {
        return parts[0];
      }
    }
    const key = crypto.randomUUID();
    sessionStorage.setItem(this.keyName, key + "|" + fingerprint);
    return key;
  }

  get total() {
    let sum = 0;
    for (const row of this.rowsList) {
      if (row.isUnavailable) {
        continue;
      }
      sum = Math.round((sum + row.currentPrice * row.quantity) * 100) / 100;
    }
    return sum;
  }

  get tax() {
    return Math.round(this.total * this.taxRate) / 100;
  }

  get grandTotal() {
    return (
      Math.round(
        (this.total + Math.round(this.total * this.taxRate) / 100) * 100,
      ) / 100
    );
  }

  private quoteItems() {
    return this.rowsList
      .filter((r) => !r.isUnavailable)
      .map((r) => ({
        productId: r.productId,
        price: r.currentPrice,
        quantity: r.quantity,
        category: r.category || "",
        bundleSaving: r.bundleSaving || 0,
      }));
  }

  refreshQuote() {
    if (!this.auth.isLoggedIn) {
      this.quote = null;
      return;
    }
    const items = this.quoteItems();
    if (items.length === 0) {
      this.quote = null;
      this.applyingCoupon = false;
      this._cdr.detectChanges();
      return;
    }
    this._shop
      .checkCoupon({ code: this.appliedCode, subtotal: this.total, items })
      .subscribe({
        next: (res) => {
          this.quote = res.data;
          this.couponMessage = "";
          this.applyingCoupon = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.quote = null;
          this.applyingCoupon = false;
          if (this.appliedCode) {
            this.couponMessage =
              err.error?.error || "this coupon can not be used now";
            this.appliedCode = "";
            this.couponForm.patchValue({ code: "" });
            this.refreshQuote();
            return;
          }
          this._cdr.detectChanges();
        },
      });
  }

  applyCoupon() {
    if (this.applyingCoupon) {
      return;
    }
    const code = String(this.couponForm.value.code || "").trim();
    if (!code) {
      this.couponMessage = "Write a coupon code first";
      return;
    }
    this.applyingCoupon = true;
    this.appliedCode = code;
    this.refreshQuote();
  }

  clearCoupon() {
    this.appliedCode = "";
    this.couponForm.patchValue({ code: "" });
    this.couponMessage = "";
    this.refreshQuote();
  }

  get shownProducts() {
    return this.quote ? this.quote.subtotal : this.total;
  }

  get shownTaxRate() {
    return this.quote ? this.quote.taxRate : this.taxRate;
  }

  get shownTax() {
    return this.quote ? this.quote.tax : this.tax;
  }

  get shownAutoDiscount() {
    return this.quote ? this.quote.autoDiscount : 0;
  }

  get shownCouponDiscount() {
    return this.quote ? this.quote.couponDiscount : 0;
  }

  get shownFinal() {
    const base = this.quote ? this.quote.finalTotal : this.grandTotal;
    return (
      Math.round(
        (base + this.shippingFee - this.pointsDiscount - this.giftCardAmount) *
          100,
      ) / 100
    );
  }

  get belowMinOrder() {
    return this.minOrder > 0 && this.shownProducts < this.minOrder;
  }

  get minOrderLeft() {
    return Math.round((this.minOrder - this.shownProducts) * 100) / 100;
  }

  get hasOverStock() {
    return this.rowsList.some((r) => r.overStock);
  }

  reasonText(row: ICartRow) {
    if (row.reason == "deleted") {
      return "deleted";
    }
    if (row.reason == "season") {
      return "not available in this season";
    }
    if (row.reason == "stock") {
      return "out of stock";
    }
    if (row.reason == "variant") {
      return "the size or the colour you picked is not available anymore";
    }
    return "not available";
  }

  get hasUnavailable() {
    return this.rowsList.some((r) => r.isUnavailable);
  }

  rowTotal(row: ICartRow) {
    return Math.round(row.currentPrice * row.quantity * 100) / 100;
  }
}
