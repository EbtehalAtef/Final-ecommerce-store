import { environment } from "../../../environments/environment";
import {
  ChangeDetectorRef,
  Component,
  DOCUMENT,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import {
  FormControl,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { AuthService } from "../../core/services/auth-service";
import { WishlistService } from "../../core/services/wishlist-service";
import { ShopService } from "../../core/services/shop-service";
import { ITestimonial } from "../../core/models/content.model";
import { ProductAPIService } from "../../core/services/product-apiservice";
import { ContentService } from "../../core/services/content-service";
import { CartService } from "../../core/services/cart-service";
import { HttpClient } from "@angular/common/http";
import { IProduct, IVariant } from "../../core/models/product.model";
import { SeoService } from "../../core/seo-service";
import { ProductCard } from "../products/product-card/product-card";
import { TPipe } from "../../core/i18n/t.pipe";

interface IJsonLdOffer {
  "@type": string;
  price: number;
  priceCurrency: string;
  availability: string;
  url: string;
}

interface IJsonLdProduct {
  "@context": string;
  "@type": string;
  name: string;
  image: string;
  description: string;
  sku: string;
  offers: IJsonLdOffer;
  brand?: { "@type": string; name: string };
  aggregateRating?: {
    "@type": string;
    ratingValue: number;
    reviewCount: number;
  };
}

@Component({
  imports: [TPipe, ReactiveFormsModule, FormsModule, ProductCard, RouterLink],
  selector: "app-product-details",
  styleUrl: "./product-details.css",
  templateUrl: "./product-details.html",
})
export class ProductDetails implements OnInit, OnDestroy {
  shownImage = "";
  brokenMain = "";
  brokenThumbs = new Set<string>();

  showImage(picture: string) {
    this.shownImage = this.staticURL + picture;
  }

  myProduct!: IProduct;
  notFound = false;
  loadError = "";
  message = "";
  messageKind: "ok" | "bad" = "ok";
  staticURL = environment.filesURL;
  reviews: ITestimonial[] = [];
  reviewsState: "loading" | "ready" | "failed" = "loading";
  reviewsPage = 1;
  reviewsPages = 1;
  reviewsTotal = 0;
  reviewsMore = false;
  reviewsError = "";
  reviewMessage = "";
  reviewPhotos: string[] = [];
  photoBusy = false;
  sendingReview = false;
  auth = inject(AuthService);
  reviewForm = new FormGroup({
    rank: new FormControl(5, [
      Validators.required,
      Validators.min(1),
      Validators.max(5),
    ]),
    message: new FormControl("", [
      Validators.required,
      Validators.maxLength(500),
    ]),
  });
  private _shop = inject(ShopService);
  private _wishlist = inject(WishlistService);
  saved = false;
  private subscriptions = new Subscription();
  private loadSub?: Subscription;
  private wantedSlug = "";

  private _seo = inject(SeoService);
  private _route = inject(ActivatedRoute);
  private _productService = inject(ProductAPIService);
  private _contentService = inject(ContentService);
  private _cart = inject(CartService);
  private _http = inject(HttpClient);
  alertEmail = "";
  alertDone = "";
  boughtTogether: {
    _id: string;
    name: string;
    slug: string;
    price: number;
    boughtTogether: number;
  }[] = [];
  recentlyViewed: { _id: string; name: string; slug: string; price: number }[] =
    [];
  bundles: {
    _id: string;
    name: string;
    price: number;
    piecesSum: number;
    saving: number;
    inStock: boolean;
  }[] = [];
  private _cdr = inject(ChangeDetectorRef);
  private _document = inject(DOCUMENT);

  ngOnInit(): void {
    this.subscriptions.add(
      this._wishlist.getIds().subscribe((ids) => {
        this.saved = !!this.myProduct && ids.includes(this.myProduct._id);
        this._cdr.detectChanges();
      }),
    );
    this.subscriptions.add(
      this._route.params.subscribe((params) => {
        const slug = params["slug"];
        this.loadProduct(slug);
      }),
    );
  }

  ngOnDestroy(): void {
    const jsonLd = this._document.getElementById("product-json-ld");
    if (jsonLd) {
      jsonLd.remove();
    }
    this.subscriptions.unsubscribe();
  }

  loadProduct(slug: string) {
    this.wantedSlug = slug;
    this.loadSub?.unsubscribe();
    this.notFound = false;
    this.loadError = "";
    const oldJsonLd = this._document.getElementById("product-json-ld");
    if (oldJsonLd) {
      oldJsonLd.remove();
    }
    this._seo.setPage({
      title: "Product - Store",
      description: "Loading the product.",
    });
    this.shownImage = "";
    this.brokenMain = "";
    this.brokenThumbs = new Set<string>();
    this.reviews = [];
    this.reviewsState = "loading";
    this.reviewsError = "";
    this.boughtTogether = [];
    this.recentlyViewed = [];
    this.bundles = [];
    this.message = "";
    this.alertEmail = "";
    this.alertDone = "";
    this.reviewMessage = "";
    this.loadSub = this._productService.getProductBySlug(slug).subscribe({
      next: (res) => {
        if (this.wantedSlug !== slug) {
          return;
        }
        this.loadError = "";
        this.myProduct = res.data;
        this.pickedSize = "";
        this.pickedColor = "";
        this.pickFirstVariant();
        this.loadExtras();
        this.loadReviews();
        this.loadPriceWatch();
        this.loadSizeGuide();
        this.loadQuestions();
        this.saved = this._wishlist.isSaved(this.myProduct._id);
        this.setProductJsonLd();
        this.setPageSeo();
        this.recordView();
        this._cdr.detectChanges();
      },
      error: (err) => {
        if (this.wantedSlug !== slug) {
          return;
        }
        if (err.status === 404) {
          this.notFound = true;
          this._seo.setPage({
            title: "Product not found - Store",
            description: "This product is not in the store any more.",
          });
          this._seo.setBreadcrumb([
            { name: "Home", path: "/home" },
            { name: "Products", path: "/products" },
          ]);
          this._cdr.detectChanges();
          return;
        }
        this.loadError =
          err.error?.error ||
          "this product could not be loaded now. Check your connection and try again.";
        this._cdr.detectChanges();
      },
    });
  }

  retryLoad() {
    this.loadProduct(this.wantedSlug);
  }

  loadReviews() {
    this.reviewsPage = 1;
    this.reviewsMore = false;
    if (this.reviewsState != "ready") {
      this.reviewsState = "loading";
    }
    this.reviewsError = "";
    this._contentService.getTestimonials(this.myProduct._id, 1, 10).subscribe({
      next: (res) => {
        this.reviews = res.data;
        this.reviewsPages = res.pages || 1;
        this.reviewsTotal =
          res.total === undefined ? res.data.length : res.total;
        this.reviewsState = "ready";
        this.setProductJsonLd();
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.reviewsError =
          err.error?.error ||
          "the reviews could not be loaded now. Try again in a moment.";
        this.reviewsState = "failed";
        this._cdr.detectChanges();
      },
    });
  }

  loadMoreReviews() {
    if (this.reviewsMore || this.reviewsPage >= this.reviewsPages) {
      return;
    }
    this.reviewsMore = true;
    this.reviewsError = "";
    const next = this.reviewsPage + 1;
    this._contentService
      .getTestimonials(this.myProduct._id, next, 10)
      .subscribe({
        next: (res) => {
          const seen = new Set(this.reviews.map((r) => r._id));
          this.reviews = this.reviews.concat(
            (res.data || []).filter((r) => !seen.has(r._id)),
          );
          this.reviewsPage = next;
          this.reviewsPages = res.pages || this.reviewsPages;
          this.reviewsTotal =
            res.total === undefined ? this.reviews.length : res.total;
          this.reviewsMore = false;
          this.setProductJsonLd();
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.reviewsMore = false;
          this.reviewsError =
            err.error?.error ||
            "more reviews could not be loaded now. Try again in a moment.";
          this._cdr.detectChanges();
        },
      });
  }

  private setPageSeo() {
    const p = this.myProduct;
    if (!p) {
      return;
    }
    const description = (p.desc || p.name).slice(0, 160);
    this._seo.setPage({
      title: `${p.name} - Store`,
      description,
      image: this.staticURL + p.imgURL,
      type: "product",
    });
    this._seo.setBreadcrumb([
      { name: "Home", path: "/home" },
      { name: "Products", path: "/products" },
      { name: p.name, path: "/product/" + p.slug },
    ]);
  }

  setProductJsonLd() {
    const id = "product-json-ld";
    const old = this._document.getElementById(id);
    if (old) {
      old.remove();
    }
    if (!this.myProduct) {
      return;
    }
    const p = this.myProduct;
    const data: IJsonLdProduct = {
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      image: this.staticURL + p.imgURL,
      description: p.desc,
      sku: String(p._id),
      offers: {
        "@type": "Offer",
        price: p.price,
        priceCurrency: "EGP",
        availability:
          p.outOfStock || !p.isAvailable
            ? "https://schema.org/OutOfStock"
            : "https://schema.org/InStock",
        url: this._document.location.origin + "/product/" + p.slug,
      },
    };
    if (p.brand) {
      data.brand = { "@type": "Brand", name: p.brand };
    }
    if (this.reviews.length > 0) {
      const total = this.reviews.reduce(
        (sum, review) => sum + Number(review.rank || 0),
        0,
      );
      data.aggregateRating = {
        "@type": "AggregateRating",
        ratingValue: Math.round((total / this.reviews.length) * 10) / 10,
        reviewCount: this.reviews.length,
      };
    }
    const script = this._document.createElement("script");
    script.type = "application/ld+json";
    script.id = id;
    script.textContent = JSON.stringify(data);
    this._document.head.appendChild(script);
  }

  onReviewPhoto(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) {
      return;
    }
    if (this.reviewPhotos.length >= 3) {
      this.reviewMessage = "Three pictures at most.";
      this._cdr.detectChanges();
      return;
    }
    this.photoBusy = true;
    this._shop.uploadReviewPhoto(file).subscribe({
      next: (res) => {
        this.photoBusy = false;
        this.reviewPhotos.push(res.data.name);
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.photoBusy = false;
        this.reviewMessage = err.error?.error || "could not add the picture";
        this._cdr.detectChanges();
      },
    });
    input.value = "";
  }

  dropPhoto(name: string) {
    this.reviewPhotos = this.reviewPhotos.filter((one) => one !== name);
    this._cdr.detectChanges();
  }

  sendReview() {
    if (this.sendingReview) {
      return;
    }
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.reviewMessage = "Choose the stars and write the review first.";
      this._cdr.detectChanges();
      return;
    }
    this.sendingReview = true;
    this._shop
      .sendTestimonial(
        "",
        Number(this.reviewForm.value.rank),
        this.reviewForm.value.message || "",
        this.myProduct._id,
        this.reviewPhotos,
      )
      .subscribe({
        next: () => {
          this.reviewMessage =
            "Thank you. Your review will show after the admin accepts it.";
          this.reviewForm.reset({ rank: 5, message: "" });
          this.reviewPhotos = [];
          this.sendingReview = false;
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.reviewMessage =
            err.status === 403
              ? "Reviews are for customers only. You are logged in as an admin."
              : err.error?.error || "could not send";
          this.sendingReview = false;
          this._cdr.detectChanges();
        },
      });
  }

  heart() {
    this._wishlist.toggle(this.myProduct._id, (error) => {
      this.message = error;
      this.messageKind = error ? "bad" : "ok";
      this._cdr.detectChanges();
    });
  }

  private readonly viewKey = "recentlyViewed";

  localViews(): string[] {
    try {
      const raw = localStorage.getItem(this.viewKey);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list)
        ? list.filter((one): one is string => typeof one === "string")
        : [];
    } catch {
      return [];
    }
  }

  private rememberView(id: string) {
    try {
      const kept = [id, ...this.localViews().filter((one) => one !== id)].slice(
        0,
        20,
      );
      localStorage.setItem(this.viewKey, JSON.stringify(kept));
    } catch {}
  }

  private recordView() {
    if (!this.myProduct) {
      return;
    }
    const id = String(this.myProduct._id);
    this.rememberView(id);
    if (this.auth.isLoggedIn && !this.auth.isAdmin) {
      this._http
        .post(environment.apiURL + "/product/" + id + "/view", {})
        .subscribe({ next: () => {}, error: () => {} });
    }
  }

  loadExtras() {
    if (!this.myProduct) {
      return;
    }
    this._http
      .get<{
        count: number;
        data: {
          _id: string;
          name: string;
          slug: string;
          price: number;
          boughtTogether: number;
        }[];
      }>(
        environment.apiURL +
          "/product/" +
          this.myProduct._id +
          "/frequently-bought",
      )
      .subscribe({
        next: (res) => {
          this.boughtTogether = res.data || [];
          this._cdr.detectChanges();
        },
        error: () => {
          this.boughtTogether = [];
        },
      });
    const localIds = this.localViews().filter(
      (pid) => pid !== String(this.myProduct._id),
    );
    this._http
      .get<{
        count: number;
        data: { _id: string; name: string; slug: string; price: number }[];
      }>(
        environment.apiURL +
          "/product/recently-viewed?exclude=" +
          this.myProduct._id +
          (localIds.length
            ? "&ids=" + encodeURIComponent(localIds.join(","))
            : ""),
      )
      .subscribe({
        next: (res) => {
          this.recentlyViewed = res.data || [];
          this._cdr.detectChanges();
        },
        error: () => {
          this.recentlyViewed = [];
        },
      });
    this._http
      .get<{
        count: number;
        data: {
          _id: string;
          name: string;
          price: number;
          piecesSum: number;
          saving: number;
          inStock: boolean;
          pieces: { product: string }[];
        }[];
      }>(environment.apiURL + "/bundle")
      .subscribe({
        next: (res) => {
          const mine = (res.data || []).filter((b) =>
            (b.pieces || []).some((p) => p.product === this.myProduct._id),
          );
          this.bundles = mine;
          this._cdr.detectChanges();
        },
        error: () => {
          this.bundles = [];
        },
      });
  }

  askStockAlert() {
    if (!this.myProduct) {
      return;
    }
    this.alertDone = "";
    const body: { email?: string } = {};
    if (!this.auth.isLoggedIn) {
      body.email = this.alertEmail.trim();
    }
    this._http
      .post<{ message: string; data: unknown }>(
        environment.apiURL + "/product/" + this.myProduct._id + "/stock-alert",
        body,
      )
      .subscribe({
        next: () => {
          this.alertDone = "We will tell you as soon as it is back.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.alertDone = err.error?.error || "could not save your request";
          this._cdr.detectChanges();
        },
      });
  }

  questions: {
    _id: string;
    name: string;
    question: string;
    answer: string;
    answeredAt?: string | null;
    createdAt: string;
  }[] = [];
  newQuestion = "";
  questionBusy = false;
  questionMsg = "";

  loadQuestions() {
    if (!this.myProduct) {
      return;
    }
    this._http
      .get<{
        message: string;
        data: {
          _id: string;
          name: string;
          question: string;
          answer: string;
          answeredAt?: string | null;
          createdAt: string;
        }[];
      }>(environment.apiURL + "/question?product=" + this.myProduct._id)
      .subscribe({
        next: (res) => {
          this.questions = res.data;
          this._cdr.detectChanges();
        },
        error: () => {
          this.questions = [];
        },
      });
  }

  askQuestion() {
    if (!this.myProduct || this.questionBusy) {
      return;
    }
    const text = String(this.newQuestion || "").trim();
    if (text.length < 5) {
      this.questionMsg = "Write your question first.";
      this._cdr.detectChanges();
      return;
    }
    this.questionBusy = true;
    this.questionMsg = "";
    this._http
      .post<{ message: string }>(environment.apiURL + "/question", {
        productId: this.myProduct._id,
        question: text,
      })
      .subscribe({
        next: () => {
          this.questionBusy = false;
          this.newQuestion = "";
          this.questionMsg =
            "Your question is with us, we will answer it here and tell you.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.questionBusy = false;
          this.questionMsg = err.error?.error || "could not send the question";
          this._cdr.detectChanges();
        },
      });
  }

  sizeGuide: {
    unit: string;
    note: string;
    rows: {
      size: string;
      chest: string;
      waist: string;
      hip: string;
      length: string;
    }[];
  } | null = null;
  sizeGuideOpen = false;

  loadSizeGuide() {
    this._http
      .get<{
        message: string;
        data: {
          unit: string;
          note: string;
          rows: {
            size: string;
            chest: string;
            waist: string;
            hip: string;
            length: string;
          }[];
        };
      }>(environment.apiURL + "/setting/size-guide")
      .subscribe({
        next: (res) => {
          this.sizeGuide = res.data;
          this._cdr.detectChanges();
        },
        error: () => {
          this.sizeGuide = null;
        },
      });
  }

  priceWatching = false;
  priceWatchMsg = "";

  loadPriceWatch() {
    if (!this.myProduct || !this.auth.isLoggedIn || this.auth.isAdmin) {
      this.priceWatching = false;
      return;
    }
    this._http
      .get<{ message: string; data: { watching: boolean } }>(
        environment.apiURL + "/product/" + this.myProduct._id + "/price-watch",
      )
      .subscribe({
        next: (res) => {
          this.priceWatching = !!res.data.watching;
          this._cdr.detectChanges();
        },
        error: () => {
          this.priceWatching = false;
        },
      });
  }

  togglePriceWatch() {
    if (!this.myProduct) {
      return;
    }
    this.priceWatchMsg = "";
    if (this.priceWatching) {
      this._http
        .delete<{ message: string }>(
          environment.apiURL +
            "/product/" +
            this.myProduct._id +
            "/price-watch",
        )
        .subscribe({
          next: () => {
            this.priceWatching = false;
            this.priceWatchMsg = "The price alert is off.";
            this._cdr.detectChanges();
          },
          error: (err) => {
            this.priceWatchMsg =
              err.error?.error || "could not stop the price alert";
            this._cdr.detectChanges();
          },
        });
      return;
    }
    this._http
      .post<{ message: string }>(
        environment.apiURL + "/product/" + this.myProduct._id + "/price-watch",
        {},
      )
      .subscribe({
        next: () => {
          this.priceWatching = true;
          this.priceWatchMsg =
            "We will email you when the price of this piece goes down.";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.priceWatchMsg =
            err.error?.error || "could not save the price alert";
          this._cdr.detectChanges();
        },
      });
  }

  addBundle(bundleId: string) {
    this._http
      .post<{ message: string; data: unknown }>(
        environment.apiURL + "/bundle/" + bundleId + "/add-to-cart",
        {},
      )
      .subscribe({
        next: () => {
          this.message = "The whole set was added to your cart";
          this.messageKind = "ok";
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.message = err.error?.error || "could not add the set";
          this.messageKind = "bad";
          this._cdr.detectChanges();
        },
      });
  }

  private cardCache = new Map<string, IProduct>();

  asCard(row: {
    _id: string;
    name: string;
    slug: string;
    price: number;
  }): IProduct {
    let made = this.cardCache.get(row._id);
    if (!made) {
      made = {
        _id: row._id,
        name: row.name,
        slug: row.slug,
        desc: "",
        price: row.price,
        imgURL: "",
        season: "",
        category: "",
        isAvailable: true,
        outOfStock: false,
        stockLeft: null,
      };
      this.cardCache.set(row._id, made);
    }
    return made;
  }

  addSuggestion(product: IProduct) {
    this._cart.add(product._id, product.price, (error) => {
      this.message = error ? error : product.name + " added to cart";
      this.messageKind = error ? "bad" : "ok";
      this._cdr.detectChanges();
    });
  }

  get gallery(): string[] {
    const all = [
      this.myProduct ? this.myProduct.imgURL : "",
      ...(this.myProduct && this.myProduct.images ? this.myProduct.images : []),
    ];
    return all.filter(
      (one, index, list) => !!one && list.indexOf(one) === index,
    );
  }

  isShown(picture: string) {
    return !!this.shownImage && this.shownImage === this.staticURL + picture;
  }

  pickedSize = "";
  pickedColor = "";

  get variantSizes(): string[] {
    const list = (this.myProduct?.variants || [])
      .map((row) => row.size)
      .filter((one) => !!one);
    return [...new Set(list)];
  }

  get variantColors(): string[] {
    const list = (this.myProduct?.variants || [])
      .map((row) => row.color)
      .filter((one) => !!one);
    return [...new Set(list)];
  }

  get pickedVariant(): IVariant | null {
    if (!this.myProduct || !this.myProduct.hasVariants) {
      return null;
    }
    return (
      (this.myProduct.variants || []).find(
        (row) =>
          (row.size || "") == this.pickedSize &&
          (row.color || "") == this.pickedColor,
      ) || null
    );
  }

  get needsChoice(): boolean {
    return !!this.myProduct?.hasVariants && !this.pickedVariant;
  }

  private leftFor(rows: IVariant[]): number {
    return rows.reduce((sum, row) => sum + Number(row.stock || 0), 0);
  }

  sizeInStock(size: string): boolean {
    return (
      this.leftFor(
        (this.myProduct?.variants || []).filter(
          (row) => (row.size || "") == size,
        ),
      ) > 0
    );
  }

  colorInStock(color: string): boolean {
    return (
      this.leftFor(
        (this.myProduct?.variants || []).filter(
          (row) => (row.color || "") == color,
        ),
      ) > 0
    );
  }

  pickSize(size: string) {
    this.pickedSize = this.pickedSize == size ? "" : size;
    this.fitColour();
  }

  pickColor(color: string) {
    this.pickedColor = this.pickedColor == color ? "" : color;
  }

  private fitColour() {
    const rows = this.myProduct?.variants || [];
    const fits = rows.filter(
      (row) => (row.size || "") == this.pickedSize && (row.color || ""),
    );
    if (
      this.pickedColor &&
      fits.some((row) => (row.color || "") == this.pickedColor)
    ) {
      return;
    }
    const withStock = fits.find((row) => Number(row.stock || 0) > 0) || fits[0];
    this.pickedColor = withStock ? withStock.color || "" : "";
  }

  private pickFirstVariant() {
    const rows = this.myProduct?.variants || [];
    if (!this.myProduct?.hasVariants || rows.length == 0) {
      return;
    }
    const sizes = [...new Set(rows.map((row) => row.size).filter(Boolean))];
    const colors = [...new Set(rows.map((row) => row.color).filter(Boolean))];
    if (sizes.length == 1) {
      this.pickedSize = sizes[0];
    }
    if (colors.length == 1) {
      this.pickedColor = colors[0];
    }
  }

  addToCart() {
    if (this.needsChoice) {
      this.message = "Choose a size and a colour first.";
      this.messageKind = "bad";
      this._cdr.detectChanges();
      return;
    }
    const variant = this.pickedVariant;
    if (variant && Number(variant.stock || 0) <= 0) {
      this.message = "This choice is out of stock.";
      this.messageKind = "bad";
      this._cdr.detectChanges();
      return;
    }
    const choice = variant
      ? {
          variantId: variant._id,
          size: variant.size,
          color: variant.color,
        }
      : undefined;
    this._cart.add(
      this.myProduct._id,
      this.myProduct.price,
      (error) => {
        this.message = error ? error : this.myProduct.name + " added to cart";
        this.messageKind = error ? "bad" : "ok";
        this._cdr.detectChanges();
      },
      choice,
    );
  }
}
