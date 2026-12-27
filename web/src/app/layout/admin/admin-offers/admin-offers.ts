import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { AdminService } from "../../../core/services/admin-service";
import { TPipe } from "../../../core/i18n/t.pipe";

interface ICoupon {
  _id: string;
  code: string;
  type: string;
  value: number;
  minSubtotal: number;
  usedCount: number;
  usageLimit: number | null;
  perUserLimit: number | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}
interface IPromotion {
  _id: string;
  name: string;
  buy: { product: string; quantity: number };
  get: { product: string; quantity: number; percentOff: number };
  priority: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}
interface IProductRow {
  _id: string;
  name: string;
}

@Component({
  imports: [TPipe, FormsModule],
  selector: "app-admin-offers",
  templateUrl: "./admin-offers.html",
})
export class AdminOffers implements OnInit {
  coupons: ICoupon[] = [];
  promotions: IPromotion[] = [];
  products: IProductRow[] = [];
  productSearch = "";
  searchMessage = "";
  promotionsError = "";
  couponPage = 1;
  couponPages = 1;
  couponTotal = 0;
  couponSearch = "";
  promoPage = 1;
  promoPages = 1;
  promoTotal = 0;
  promoSearch = "";
  productPage = 1;
  productPages = 1;
  productTotal = 0;
  couponLoading = false;
  promoLoading = false;
  productLoading = false;
  message = "";
  saved = "";
  editingId = "";
  editCode = "";
  editType: "percent" | "fixed" = "percent";
  editValue: number | null = null;
  editMinSubtotal: number | null = null;
  editPerUserLimit: number | null = null;
  editUsageLimit: number | null = null;
  editStartsAt = "";
  editEndsAt = "";
  editProblem = "";
  couponSaving = false;
  couponBusy = "";

  code = "";
  type: "percent" | "fixed" = "percent";
  value: number | null = null;
  minSubtotal: number | null = null;
  perUserLimit: number | null = null;

  promoName = "";
  buyProduct = "";
  buyQuantity = 2;
  getProduct = "";
  getQuantity = 1;
  percentOff = 100;
  promoPriority: number | null = 0;
  promoStartsAt = "";
  promoEndsAt = "";

  editingPromoId = "";
  editPromoName = "";
  editBuyProduct = "";
  editBuyQuantity: number | null = null;
  editGetProduct = "";
  editGetQuantity: number | null = null;
  editPercentOff: number | null = null;
  editPromoPriority: number | null = null;
  editPromoStartsAt = "";
  editPromoEndsAt = "";
  editPromoProblem = "";
  promoSaving = false;
  promoBusy = "";

  private _admin = inject(AdminService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
    this.searchProducts();
  }

  selectedProductIds() {
    return [
      this.buyProduct,
      this.getProduct,
      this.editBuyProduct,
      this.editGetProduct,
    ].filter((id) => !!id);
  }

  searchProducts(reset: boolean = true) {
    this.searchMessage = "";
    this.productLoading = true;
    if (reset) {
      this.productPage = 1;
    }
    const term = this.productSearch.trim();
    const path =
      "/product?limit=10&page=" +
      this.productPage +
      (term ? "&search=" + encodeURIComponent(term) : "");
    this._admin.getList<IProductRow>(path).subscribe({
      next: (res) => {
        const rows = res.data || [];
        const keep = this.products.filter((p) =>
          this.selectedProductIds().includes(p._id),
        );
        const seen = new Set(keep.map((p) => p._id));
        this.products = keep.concat(rows.filter((r) => !seen.has(r._id)));
        this.productPages = res.pages || 1;
        this.productTotal =
          res.total === undefined ? this.products.length : res.total;
        this.productLoading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.productLoading = false;
        this.searchMessage = err.error?.error || "could not load the products";
        this._cdr.detectChanges();
      },
    });
  }

  productPrev() {
    if (this.productPage < 2) {
      return;
    }
    this.productPage = this.productPage - 1;
    this.searchProducts(false);
  }

  productNext() {
    if (this.productPage >= this.productPages) {
      return;
    }
    this.productPage = this.productPage + 1;
    this.searchProducts(false);
  }

  load() {
    this.loadCoupons();
    this.loadPromotions();
  }

  loadCoupons() {
    this.couponLoading = true;
    const term = this.couponSearch.trim();
    const path =
      "/coupon?limit=10&page=" +
      this.couponPage +
      (term ? "&search=" + encodeURIComponent(term) : "");
    this._admin.getList<ICoupon>(path).subscribe({
      next: (res) => {
        const rows = res.data || [];
        if (rows.length == 0 && this.couponPage > 1) {
          this.couponPage = this.couponPage - 1;
          this.loadCoupons();
          return;
        }
        this.message = "";
        this.coupons = rows;
        this.couponPages = res.pages || 1;
        this.couponTotal = res.total === undefined ? rows.length : res.total;
        this.couponLoading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.couponLoading = false;
        this.message = err.error?.error || "could not load the coupons";
        this._cdr.detectChanges();
      },
    });
  }

  searchCoupons() {
    this.couponPage = 1;
    this.loadCoupons();
  }

  couponPrev() {
    if (this.couponPage < 2) {
      return;
    }
    this.couponPage = this.couponPage - 1;
    this.loadCoupons();
  }

  couponNext() {
    if (this.couponPage >= this.couponPages) {
      return;
    }
    this.couponPage = this.couponPage + 1;
    this.loadCoupons();
  }

  loadPromotions() {
    this.promoLoading = true;
    const term = this.promoSearch.trim();
    const path =
      "/coupon/promotion/all?limit=10&page=" +
      this.promoPage +
      (term ? "&search=" + encodeURIComponent(term) : "");
    this._admin.getList<IPromotion>(path).subscribe({
      next: (res) => {
        const rows = res.data || [];
        if (rows.length == 0 && this.promoPage > 1) {
          this.promoPage = this.promoPage - 1;
          this.loadPromotions();
          return;
        }
        this.promotions = rows;
        this.promoPages = res.pages || 1;
        this.promoTotal = res.total === undefined ? rows.length : res.total;
        this.promotionsError = "";
        this.promoLoading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.promotions = [];
        this.promoLoading = false;
        this.promotionsError =
          err.error?.error || "could not load the automatic offers";
        this._cdr.detectChanges();
      },
    });
  }

  searchPromotions() {
    this.promoPage = 1;
    this.loadPromotions();
  }

  promoPrev() {
    if (this.promoPage < 2) {
      return;
    }
    this.promoPage = this.promoPage - 1;
    this.loadPromotions();
  }

  promoNext() {
    if (this.promoPage >= this.promoPages) {
      return;
    }
    this.promoPage = this.promoPage + 1;
    this.loadPromotions();
  }

  addCoupon() {
    this.saved = "";
    const body: {
      code: string;
      type: string;
      value: number;
      minSubtotal?: number;
      perUserLimit?: number;
    } = { code: this.code.trim(), type: this.type, value: Number(this.value) };
    if (this.minSubtotal) {
      body.minSubtotal = Number(this.minSubtotal);
    }
    if (this.perUserLimit) {
      body.perUserLimit = Number(this.perUserLimit);
    }
    this._admin.add<ICoupon>("/coupon", body).subscribe({
      next: () => {
        this.saved = "Coupon created.";
        this.code = "";
        this.value = null;
        this.minSubtotal = null;
        this.perUserLimit = null;
        this.load();
      },
      error: (err) => {
        this.message = err.error?.error || "could not create the coupon";
        this._cdr.detectChanges();
      },
    });
  }

  startEdit(coupon: ICoupon) {
    this.message = "";
    this.saved = "";
    this.editProblem = "";
    this.editingId = coupon._id;
    this.editCode = coupon.code;
    this.editType = coupon.type === "fixed" ? "fixed" : "percent";
    this.editValue = coupon.value;
    this.editMinSubtotal = coupon.minSubtotal || null;
    this.editPerUserLimit = coupon.perUserLimit || null;
    this.editUsageLimit = coupon.usageLimit || null;
    this.editStartsAt = coupon.startsAt
      ? String(coupon.startsAt).slice(0, 10)
      : "";
    this.editEndsAt = coupon.endsAt ? String(coupon.endsAt).slice(0, 10) : "";
    this._cdr.detectChanges();
  }

  cancelEdit() {
    this.editingId = "";
    this.editProblem = "";
  }

  private couponProblem() {
    const code = this.editCode.trim();
    if (!/^[A-Za-z0-9_-]{3,20}$/.test(code)) {
      return "The code needs 3 to 20 letters, numbers, dash or underscore";
    }
    const value = Number(this.editValue);
    if (this.editValue === null || !isFinite(value) || value <= 0) {
      return "The value has to be more than 0";
    }
    if (this.editType === "percent" && value > 100) {
      return "A percentage can not be more than 100";
    }
    if (
      this.editStartsAt &&
      this.editEndsAt &&
      this.editStartsAt > this.editEndsAt
    ) {
      return "The end date has to be after the start date";
    }
    return "";
  }

  saveCoupon() {
    if (this.couponSaving) {
      return;
    }
    this.message = "";
    this.saved = "";
    const problem = this.couponProblem();
    if (problem) {
      this.editProblem = problem;
      this._cdr.detectChanges();
      return;
    }
    this.editProblem = "";
    this.couponSaving = true;
    const body = {
      code: this.editCode.trim(),
      type: this.editType,
      value: Number(this.editValue),
      minSubtotal:
        this.editMinSubtotal === null || this.editMinSubtotal === undefined
          ? null
          : Number(this.editMinSubtotal),
      perUserLimit:
        this.editPerUserLimit === null || this.editPerUserLimit === undefined
          ? null
          : Number(this.editPerUserLimit),
      usageLimit:
        this.editUsageLimit === null || this.editUsageLimit === undefined
          ? null
          : Number(this.editUsageLimit),
      startsAt: this.editStartsAt || null,
      endsAt: this.editEndsAt || null,
    };
    this._admin.patch<ICoupon>("/coupon/" + this.editingId, body).subscribe({
      next: () => {
        this.couponSaving = false;
        this.editingId = "";
        this.saved = "Coupon saved.";
        this.load();
      },
      error: (err) => {
        this.couponSaving = false;
        this.message = err.error?.error || "could not save the coupon";
        this._cdr.detectChanges();
      },
    });
  }

  toggleCoupon(coupon: ICoupon) {
    if (this.couponBusy) {
      return;
    }
    this.message = "";
    this.saved = "";
    this.couponBusy = coupon._id;
    this._admin
      .patch<ICoupon>("/coupon/" + coupon._id, { isActive: !coupon.isActive })
      .subscribe({
        next: () => {
          this.couponBusy = "";
          this.saved = coupon.isActive
            ? "Coupon switched off."
            : "Coupon switched on.";
          this.load();
        },
        error: (err) => {
          this.couponBusy = "";
          this.message = err.error?.error || "could not change the coupon";
          this._cdr.detectChanges();
        },
      });
  }

  removeCoupon(coupon: ICoupon) {
    if (!confirm("Delete the coupon " + coupon.code + "?")) {
      return;
    }
    this._admin.remove<ICoupon>("/coupon/" + coupon._id).subscribe({
      next: () => {
        this.saved = "Coupon deleted.";
        this.load();
      },
      error: (err) => {
        this.message = err.error?.error || "could not delete the coupon";
        this._cdr.detectChanges();
      },
    });
  }

  addPromotion() {
    this.saved = "";
    const body = {
      name: this.promoName.trim(),
      buy: { product: this.buyProduct, quantity: Number(this.buyQuantity) },
      get: {
        product: this.getProduct,
        quantity: Number(this.getQuantity),
        percentOff: Number(this.percentOff),
      },
      priority:
        this.promoPriority === null || this.promoPriority === undefined
          ? 0
          : Number(this.promoPriority),
      startsAt: this.promoStartsAt || null,
      endsAt: this.promoEndsAt || null,
    };
    this._admin.add<IPromotion>("/coupon/promotion", body).subscribe({
      next: () => {
        this.saved =
          "Offer created. It comes off the total by itself at checkout.";
        this.promoName = "";
        this.promoStartsAt = "";
        this.promoEndsAt = "";
        this.load();
      },
      error: (err) => {
        this.message = err.error?.error || "could not create the offer";
        this._cdr.detectChanges();
      },
    });
  }

  startPromoEdit(promotion: IPromotion) {
    this.message = "";
    this.saved = "";
    this.editPromoProblem = "";
    this.editingPromoId = promotion._id;
    this.editPromoName = promotion.name;
    this.editBuyProduct = promotion.buy.product;
    this.editBuyQuantity = promotion.buy.quantity;
    this.editGetProduct = promotion.get.product;
    this.editGetQuantity = promotion.get.quantity;
    this.editPercentOff = promotion.get.percentOff;
    this.editPromoPriority = promotion.priority || 0;
    this.editPromoStartsAt = promotion.startsAt
      ? String(promotion.startsAt).slice(0, 10)
      : "";
    this.editPromoEndsAt = promotion.endsAt
      ? String(promotion.endsAt).slice(0, 10)
      : "";
    this._cdr.detectChanges();
  }

  cancelPromoEdit() {
    this.editingPromoId = "";
    this.editPromoProblem = "";
  }

  private promoProblem() {
    if (!this.editPromoName.trim()) {
      return "The offer needs a name";
    }
    if (!this.editBuyProduct || !this.editGetProduct) {
      return "Choose the product to buy and the product to get";
    }
    const buyQuantity = Number(this.editBuyQuantity);
    if (
      this.editBuyQuantity === null ||
      !Number.isInteger(buyQuantity) ||
      buyQuantity < 1
    ) {
      return "The buy quantity has to be a whole number, 1 or more";
    }
    const getQuantity = Number(this.editGetQuantity);
    if (
      this.editGetQuantity === null ||
      !Number.isInteger(getQuantity) ||
      getQuantity < 1
    ) {
      return "The get quantity has to be a whole number, 1 or more";
    }
    const percentOff = Number(this.editPercentOff);
    if (
      this.editPercentOff === null ||
      !isFinite(percentOff) ||
      percentOff < 1 ||
      percentOff > 100
    ) {
      return "The percent off has to be from 1 to 100";
    }
    const priority = Number(this.editPromoPriority);
    if (
      this.editPromoPriority === null ||
      !Number.isInteger(priority) ||
      priority < 0 ||
      priority > 9999
    ) {
      return "The priority has to be a whole number from 0 to 9999";
    }
    if (
      this.editPromoStartsAt &&
      this.editPromoEndsAt &&
      this.editPromoStartsAt > this.editPromoEndsAt
    ) {
      return "The end date has to be after the start date";
    }
    return "";
  }

  savePromotion() {
    if (this.promoSaving) {
      return;
    }
    this.message = "";
    this.saved = "";
    const problem = this.promoProblem();
    if (problem) {
      this.editPromoProblem = problem;
      this._cdr.detectChanges();
      return;
    }
    this.editPromoProblem = "";
    this.promoSaving = true;
    const body = {
      name: this.editPromoName.trim(),
      buy: {
        product: this.editBuyProduct,
        quantity: Number(this.editBuyQuantity),
      },
      get: {
        product: this.editGetProduct,
        quantity: Number(this.editGetQuantity),
        percentOff: Number(this.editPercentOff),
      },
      priority: Number(this.editPromoPriority),
      startsAt: this.editPromoStartsAt || null,
      endsAt: this.editPromoEndsAt || null,
    };
    this._admin
      .patch<IPromotion>("/coupon/promotion/" + this.editingPromoId, body)
      .subscribe({
        next: () => {
          this.promoSaving = false;
          this.editingPromoId = "";
          this.saved = "Offer saved.";
          this.load();
        },
        error: (err) => {
          this.promoSaving = false;
          this.message = err.error?.error || "could not save the offer";
          this._cdr.detectChanges();
        },
      });
  }

  togglePromotion(promotion: IPromotion) {
    if (this.promoBusy) {
      return;
    }
    this.message = "";
    this.saved = "";
    this.promoBusy = promotion._id;
    this._admin
      .patch<IPromotion>("/coupon/promotion/" + promotion._id, {
        isActive: !promotion.isActive,
      })
      .subscribe({
        next: () => {
          this.promoBusy = "";
          this.saved = promotion.isActive
            ? "Offer switched off."
            : "Offer switched on.";
          this.load();
        },
        error: (err) => {
          this.promoBusy = "";
          this.message = err.error?.error || "could not change the offer";
          this._cdr.detectChanges();
        },
      });
  }

  removePromotion(promotion: IPromotion) {
    if (!confirm('Delete the offer "' + promotion.name + '"?')) {
      return;
    }
    this._admin
      .remove<IPromotion>("/coupon/promotion/" + promotion._id)
      .subscribe({
        next: () => {
          this.saved = "Offer deleted.";
          this.load();
        },
        error: (err) => {
          this.message = err.error?.error || "could not delete the offer";
          this._cdr.detectChanges();
        },
      });
  }

  productName(id: string) {
    const found = this.products.find((p) => p._id === id);
    return found ? found.name : "a product";
  }
}
