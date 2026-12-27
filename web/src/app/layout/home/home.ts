import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { SeoService } from "../../core/seo-service";
import { HomeService } from "../../core/services/home-service";
import { CartService } from "../../core/services/cart-service";
import { AuthService } from "../../core/services/auth-service";
import { ShopService } from "../../core/services/shop-service";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { IHomeSection } from "../../core/models/home.model";
import { ICategory } from "../../core/models/category.model";
import { CategoryService } from "../../core/services/category-service";
import { IProduct } from "../../core/models/product.model";
import { ContentService } from "../../core/services/content-service";
import { IStore, ITestimonial } from "../../core/models/content.model";
import { ProductCard } from "../products/product-card/product-card";
import { RouterLink } from "@angular/router";
import { environment } from "../../../environments/environment";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ProductCard, ReactiveFormsModule, RouterLink],
  selector: "app-home",
  styleUrl: "./home.css",
  templateUrl: "./home.html",
})
export class Home implements OnInit {
  sectionsList: IHomeSection[] = [];
  categoriesList: ICategory[] = [];
  newArrivals: IHomeSection[] = [];
  bestSellers: IHomeSection[] = [];
  seasonal: IHomeSection[] = [];
  offers: IHomeSection[] = [];
  others: IHomeSection[] = [];
  testimonialsList: ITestimonial[] = [];
  message = "";
  messageKind: "ok" | "bad" = "ok";
  loadError = "";
  store: IStore = {
    logo: "",
    storeName: "Store",
    contactEmail: "",
    contactPhone: "",
    contactAddress: "",
    heroTitle: "",
    heroText: "",
    heroImage: "",
  };
  staticURL = environment.filesURL;
  heroBroken = "";
  brokenTiles = new Set<string>();
  private _homeService = inject(HomeService);
  private _categories = inject(CategoryService);
  private _contentService = inject(ContentService);
  private _cart = inject(CartService);
  private _shop = inject(ShopService);
  auth = inject(AuthService);
  reviewMessage = "";
  reviewForm = new FormGroup({
    name: new FormControl("", [Validators.required, Validators.maxLength(60)]),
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
  sendingReview = false;
  private _cdr = inject(ChangeDetectorRef);
  private _seo = inject(SeoService);

  ngOnInit(): void {
    this._contentService.getStoreData().subscribe({
      next: (store) => {
        this.store = store;
        this._seo.setPage({
          title: (store.storeName || "Store") + " - Home",
          description: (
            store.heroText ||
            store.heroTitle ||
            "An online store for products, with a cart, orders, returns and reviews."
          ).slice(0, 160),
          image: store.heroImage ? this.staticURL + store.heroImage : undefined,
        });
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loadError = err.error?.error || "could not load the store details";
        this._cdr.detectChanges();
      },
    });
    this._contentService.refreshStore();
    this._categories.getAllCategories().subscribe({
      next: (res) => {
        this.categoriesList = res.data;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.categoriesList = [];
        this.loadError = err.error?.error || "could not load the collections";
        this._cdr.detectChanges();
      },
    });
    this._homeService.getHome().subscribe({
      next: (res) => {
        this.sectionsList = res.data;
        this.splitSections();
        this.reviewForm.patchValue({ name: this.auth.user?.name || "" });
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.sectionsList = [];
        this.splitSections();
        this.loadError =
          err.error?.error || "could not load the products on the home page";
        this._cdr.detectChanges();
      },
    });
    this._contentService.getTestimonials().subscribe({
      next: (res) => {
        this.testimonialsList = res.data;
        this._cdr.detectChanges();
      },
      error: () => {
        this.testimonialsList = [];
      },
    });
  }

  tileFailed(slug: string) {
    this.brokenTiles.add(slug);
    this._cdr.detectChanges();
  }

  get collections(): ICategory[] {
    return this.categoriesList
      .filter((c) => !c.parent && c.isVisible !== false)
      .slice(0, 3);
  }

  private splitSections() {
    const filled = this.sectionsList.filter(
      (s) => (s.products || []).length > 0,
    );
    const of = (test: (text: string) => boolean) =>
      filled.filter((s) => test(String(s.slug || s.title || "").toLowerCase()));
    this.newArrivals = of((t) => /new|arrival/.test(t));
    this.bestSellers = of((t) => /best|seller|top|popular/.test(t));
    this.seasonal = of((t) => /season/.test(t));
    this.offers = of((t) => /offer|sale|discount|deal/.test(t));
    const placed = [
      ...this.newArrivals,
      ...this.bestSellers,
      ...this.seasonal,
      ...this.offers,
    ];
    this.others = filled.filter((s) => !placed.includes(s));
  }

  addToCart(product: IProduct) {
    this._cart.add(product._id, product.price, (error) => {
      this.message = error ? error : product.name + " added to cart";
      this.messageKind = error ? "bad" : "ok";
      this._cdr.detectChanges();
    });
  }

  sendReview() {
    if (this.sendingReview) {
      return;
    }
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      this.reviewMessage =
        "Write your name, choose the stars and write the review first.";
      this._cdr.detectChanges();
      return;
    }
    this.sendingReview = true;
    this.reviewMessage = "";
    this._shop
      .sendTestimonial(
        this.reviewForm.value.name || "",
        Number(this.reviewForm.value.rank),
        this.reviewForm.value.message || "",
      )
      .subscribe({
        next: () => {
          this.sendingReview = false;
          this.reviewMessage =
            "Thank you. Your review will show after the admin accepts it.";
          this.reviewForm.reset({
            name: this.auth.user?.name || "",
            rank: 5,
            message: "",
          });
          this._cdr.detectChanges();
        },
        error: (err) => {
          this.sendingReview = false;
          this.reviewMessage = err.error?.error || "could not send";
          this._cdr.detectChanges();
        },
      });
  }
}
