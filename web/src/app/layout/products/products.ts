import {
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { ActivatedRoute, Params, Router, RouterLink } from "@angular/router";
import { ProductAPIService } from "../../core/services/product-apiservice";
import { SeoService } from "../../core/seo-service";
import { CategoryService } from "../../core/services/category-service";
import { HomeService } from "../../core/services/home-service";
import { CartService } from "../../core/services/cart-service";
import { IProduct } from "../../core/models/product.model";
import { ICategory } from "../../core/models/category.model";
import { IHomeSection } from "../../core/models/home.model";
import { Subscription } from "rxjs";
import { ProductCard } from "./product-card/product-card";
import { Pager } from "../../shared/pager/pager";
import { TPipe } from "../../core/i18n/t.pipe";

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink, ProductCard, Pager],
  selector: "app-products",
  styleUrl: "./products.css",
  templateUrl: "./products.html",
})
export class Products implements OnInit, OnDestroy {
  productsList: IProduct[] = [];
  categoriesList: ICategory[] = [];
  message = "";
  messageKind: "ok" | "bad" = "ok";
  loadError = "";
  filterError = "";
  categoriesFailed = false;
  loading = false;
  suggestions: string[] = [];
  toast = "";
  toastHasCart = false;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  compareList: { id: string; slug: string; name: string }[] = [];
  page = 1;
  pages = 1;
  total = 0;

  sizesList: string[] = [];
  colorsList: string[] = [];
  brandsList: string[] = [];

  filterForm = new FormGroup({
    search: new FormControl(""),
    category: new FormControl(""),
    minPrice: new FormControl(""),
    maxPrice: new FormControl(""),
    available: new FormControl(""),
    size: new FormControl(""),
    color: new FormControl(""),
    brand: new FormControl(""),
  });

  sortControl = new FormControl("");
  sectionSlug = "";
  sectionTitle = "";
  private homeSections: IHomeSection[] | null = null;
  private storageKey = "productFilters";
  private firstLoad = true;

  private _productService = inject(ProductAPIService);
  private _categoryService = inject(CategoryService);
  private _cart = inject(CartService);
  private _cdr = inject(ChangeDetectorRef);
  private _seo = inject(SeoService);
  private _homeService = inject(HomeService);
  private _router = inject(Router);
  private suggestTimer: ReturnType<typeof setTimeout> | null = null;
  private suggestSub?: Subscription;
  private listSub?: Subscription;
  private paramSub?: Subscription;
  private _route = inject(ActivatedRoute);

  ngOnInit(): void {
    this.loadCategories();
    this.loadVariantOptions();
    this.restoreFilters();
    this.loadCompare();
    this.paramSub = this._route.queryParams.subscribe((params) => {
      this.useQueryParams(params);
      this.loadProducts();
    });
  }

  loadVariantOptions() {
    this._productService.getVariantOptions().subscribe({
      next: (res) => {
        this.sizesList = res.data.sizes || [];
        this.colorsList = res.data.colors || [];
        this.brandsList =
          (res.data as unknown as { brands?: string[] }).brands || [];
        this._cdr.detectChanges();
      },
      error: () => {
        this.sizesList = [];
        this.colorsList = [];
        this.brandsList = [];
      },
    });
  }

  loadCategories() {
    this._categoryService.getAllCategories().subscribe({
      next: (res) => {
        this.categoriesList = res.data;
        this.filterError = "";
        this.categoriesFailed = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.categoriesList = [];
        this.categoriesFailed = true;
        this.filterError =
          err.error?.error ||
          "could not load the categories, so the category filter is empty";
        this._cdr.detectChanges();
      },
    });
  }

  private useQueryParams(params: Params) {
    const text = (x: unknown) =>
      typeof x === "string" || typeof x === "number" ? String(x).trim() : "";
    const allowedSorts = [
      "createdAt-asc",
      "name-asc",
      "name-desc",
      "price-asc",
      "price-desc",
    ];
    const wanted = {
      search: text(params["search"]),
      category: text(params["category"]),
      minPrice: text(params["minPrice"]),
      maxPrice: text(params["maxPrice"]),
      available: text(params["available"]),
      size: text(params["size"]),
      color: text(params["color"]),
      brand: text(params["brand"]),
    };
    const sort = allowedSorts.includes(text(params["sort"]))
      ? text(params["sort"])
      : "";
    const n = Number(text(params["page"]));
    const page = Number.isInteger(n) && n >= 1 ? n : 1;
    const section = text(params["section"]);
    const fromURL =
      sort !== "" ||
      page > 1 ||
      section !== "" ||
      Object.values(wanted).some((value) => value !== "");
    if (section !== this.sectionSlug) {
      this.sectionSlug = section;
      this.sectionTitle = "";
      this.loadSectionTitle();
    }
    if (fromURL) {
      this.filterForm.setValue(wanted);
      this.sortControl.setValue(sort);
      this.page = page;
    } else if (!this.firstLoad) {
      this.filterForm.reset({
        search: "",
        category: "",
        minPrice: "",
        maxPrice: "",
        available: "",
        size: "",
        color: "",
      });
      this.sortControl.setValue("");
      this.page = 1;
    }
    this.firstLoad = false;
  }

  private saveFilters() {
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          ...this.filterForm.value,
          sort: this.sortControl.value,
          page: this.page,
        }),
      );
    } catch {}
  }

  private restoreFilters() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.storageKey) || "null");
      if (!saved || typeof saved !== "object") {
        return;
      }
      const text = (x: unknown) =>
        typeof x === "string" || typeof x === "number" ? String(x) : "";
      this.filterForm.setValue({
        search: text(saved.search),
        category: text(saved.category),
        minPrice: text(saved.minPrice),
        maxPrice: text(saved.maxPrice),
        available: text(saved.available),
        size: text(saved.size),
        color: text(saved.color),
        brand: text(saved.brand),
      });
      const allowedSorts = [
        "createdAt-asc",
        "name-asc",
        "name-desc",
        "price-asc",
        "price-desc",
      ];
      this.sortControl.setValue(
        allowedSorts.includes(saved.sort) ? saved.sort : "",
      );
      const n = Number(saved.page);
      this.page = Number.isInteger(n) && n >= 1 ? n : 1;
    } catch {
      localStorage.removeItem(this.storageKey);
    }
  }

  search() {
    this.page = 1;
    this.loadProducts();
  }

  changePage(n: number) {
    this.page = n;
    this.loadProducts();
  }

  loadProducts() {
    this.listSub?.unsubscribe();
    this.loading = true;
    const v = this.filterForm.value;
    let filters = "page=" + this.page;
    if (v.search) {
      filters = filters + "&search=" + encodeURIComponent(v.search);
    }
    if (v.category) {
      filters = filters + "&category=" + v.category;
    }
    if (v.minPrice) {
      filters = filters + "&minPrice=" + v.minPrice;
    }
    if (v.maxPrice) {
      filters = filters + "&maxPrice=" + v.maxPrice;
    }
    if (v.available) {
      filters = filters + "&available=" + v.available;
    }
    if (v.size) {
      filters = filters + "&size=" + encodeURIComponent(v.size);
    }
    if (v.color) {
      filters = filters + "&color=" + encodeURIComponent(v.color);
    }
    if (v.brand) {
      filters = filters + "&brand=" + encodeURIComponent(v.brand);
    }
    if (this.sectionSlug) {
      filters = filters + "&section=" + encodeURIComponent(this.sectionSlug);
    }
    const sort = this.sortControl.value;
    if (sort) {
      const [field, order] = sort.split("-");
      filters = filters + "&sort=" + field + "&order=" + order;
    }
    this.saveFilters();
    this.listSub = this._productService.getAllProducts(filters).subscribe({
      next: (res) => {
        const what = this.sectionTitle
          ? this.sectionTitle
          : v.search
            ? `Search: ${v.search}`
            : v.category
              ? `Category: ${v.category}`
              : "All products";
        this._seo.setPage({
          title: `${what} - Store`,
          description: `${what} at Store. Filter by price, brand and availability.`,
        });
        this._seo.setBreadcrumb([
          { name: "Home", path: "/home" },
          { name: "Products", path: "/products" },
        ]);
        this.loadError = "";
        this.loading = false;
        this.productsList = res.data;
        this.total = res.total ?? res.data.length;
        this.pages = res.pages ?? 1;
        if (this.page > (res.pages ?? 1)) {
          this.page = res.pages ?? 1;
          this.loadProducts();
          return;
        }
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.loadError = err.error?.error || "could not load the products";
        this._cdr.detectChanges();
      },
    });
  }

  private loadSectionTitle() {
    if (!this.sectionSlug) {
      this.sectionTitle = "";
      return;
    }
    if (this.homeSections) {
      const found = this.homeSections.find((s) => s.slug === this.sectionSlug);
      this.sectionTitle = found ? found.title : "";
      this._cdr.detectChanges();
      return;
    }
    this._homeService.getHome().subscribe({
      next: (res) => {
        this.homeSections = res.data;
        const found = res.data.find((s) => s.slug === this.sectionSlug);
        this.sectionTitle = found ? found.title : "";
        this._cdr.detectChanges();
      },
      error: () => {
        this.sectionTitle = "";
      },
    });
  }

  clearVariants() {
    this.filterForm.patchValue({ size: "", color: "", brand: "" });
    this.search();
  }

  clearFilters() {
    this.filterForm.reset({
      search: "",
      category: "",
      minPrice: "",
      maxPrice: "",
      available: "",
      size: "",
      color: "",
    });
    this.sortControl.setValue("");
    if (this.sectionSlug) {
      this._router.navigate(["/products"]);
      return;
    }
    this.search();
  }

  addToCart(product: IProduct) {
    this._cart.add(product._id, product.price, (error) => {
      this.message = error ? error : product.name + " added to cart";
      this.messageKind = error ? "bad" : "ok";
      this.showToast(error ? error : product.name + " added to cart");
      this._cdr.detectChanges();
    });
  }

  showToast(text: string) {
    this.toast = text;
    this.toastHasCart = true;
    this._cdr.detectChanges();
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
    }
    this.toastTimer = setTimeout(() => {
      this.toast = "";
      this.toastHasCart = false;
      this._cdr.detectChanges();
    }, 5000);
  }

  suggest() {
    const word = String(this.filterForm.value.search || "").trim();
    if (this.suggestTimer) {
      clearTimeout(this.suggestTimer);
      this.suggestTimer = null;
    }
    this.suggestSub?.unsubscribe();
    if (word.length < 2) {
      this.suggestions = [];
      return;
    }
    this.suggestTimer = setTimeout(() => {
      this.suggestTimer = null;
      this.suggestSub = this._productService
        .getAllProducts("search=" + encodeURIComponent(word) + "&limit=5")
        .subscribe({
          next: (res) => {
            this.suggestions = (res.data || [])
              .map((p) => p.name)
              .filter((name, index, all) => all.indexOf(name) === index);
            this._cdr.detectChanges();
          },
          error: () => {
            this.suggestions = [];
          },
        });
    }, 350);
  }

  ngOnDestroy(): void {
    if (this.suggestTimer) {
      clearTimeout(this.suggestTimer);
    }
    this.suggestSub?.unsubscribe();
    this.listSub?.unsubscribe();
    this.paramSub?.unsubscribe();
  }

  private compareKey = "compareList";

  loadCompare() {
    try {
      const saved = JSON.parse(localStorage.getItem(this.compareKey) || "[]");
      this.compareList = Array.isArray(saved) ? saved : [];
    } catch {
      this.compareList = [];
    }
  }

  inCompare(product: IProduct) {
    return this.compareList.some((p) => p.id === product._id);
  }

  toggleCompare(product: IProduct) {
    if (this.inCompare(product)) {
      this.compareList = this.compareList.filter((p) => p.id !== product._id);
      this.showToast(product.name + " taken out of the comparison");
    } else {
      if (this.compareList.length >= 4) {
        this.showToast("You can compare 4 products at a time");
        return;
      }
      this.compareList = [
        ...this.compareList,
        { id: product._id, slug: product.slug, name: product.name },
      ];
      this.showToast(product.name + " added to the comparison");
    }
    localStorage.setItem(this.compareKey, JSON.stringify(this.compareList));
    this._cdr.detectChanges();
  }
}
