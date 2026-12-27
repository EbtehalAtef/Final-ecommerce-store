import { ChangeDetectorRef, Component, inject, OnInit } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { ProductAPIService } from "../../core/services/product-apiservice";
import { CategoryService } from "../../core/services/category-service";
import { SeoService } from "../../core/seo-service";
import { TPipe } from "../../core/i18n/t.pipe";
import { ICategory } from "../../core/models/category.model";
import { environment } from "../../../environments/environment";

export interface IOutfitPiece {
  role: string;
  why: string;
  product: {
    _id: string;
    name: string;
    slug: string;
    price: number;
    imgURL: string;
    season?: string;
  };
}

export interface IOutfit {
  occasion: string;
  occasionNote?: string;
  budget: number;
  total: number;
  left: number;
  pieces: IOutfitPiece[];
  rules: string[];
}

@Component({
  imports: [TPipe, ReactiveFormsModule, RouterLink],
  selector: "app-stylist",
  templateUrl: "./stylist.html",
})
export class Stylist implements OnInit {
  categoriesList: ICategory[] = [];
  outfit: IOutfit | null = null;
  loading = false;
  error = "";
  occasions = ["casual", "work", "evening", "event"];
  staticURL = environment.filesURL;
  form = new FormGroup({
    occasion: new FormControl("casual"),
    season: new FormControl("all"),
    budget: new FormControl("2000"),
    category: new FormControl(""),
    color: new FormControl(""),
  });
  private _products = inject(ProductAPIService);
  private _categories = inject(CategoryService);
  private _seo = inject(SeoService);
  private _cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this._seo.setPage({
      title: "Style assistant - Store",
      description:
        "A look built from the products of the store with clear rules, not AI.",
    });
    this._categories.getAllCategories().subscribe({
      next: (res) => {
        this.categoriesList = res.data.filter((c) => !c.parent);
        this._cdr.detectChanges();
      },
      error: () => {
        this.categoriesList = [];
      },
    });
  }

  suggest() {
    if (this.loading) {
      return;
    }
    const budget = Number(this.form.value.budget);
    if (!Number.isFinite(budget) || budget <= 0) {
      this.error = "Write a budget bigger than 0.";
      this.outfit = null;
      return;
    }
    this.error = "";
    this.loading = true;
    const v = this.form.value;
    const parts = [
      "budget=" + budget,
      "occasion=" + encodeURIComponent(v.occasion || "casual"),
    ];
    if (v.season && v.season !== "all") {
      parts.push("season=" + v.season);
    }
    if (v.category) {
      parts.push("category=" + encodeURIComponent(v.category));
    }
    if (v.color) {
      parts.push("color=" + encodeURIComponent(v.color));
    }
    this._products.getOutfit(parts.join("&")).subscribe({
      next: (res) => {
        this.outfit = res.data;
        this.loading = false;
        this._cdr.detectChanges();
      },
      error: (err) => {
        this.outfit = null;
        this.loading = false;
        this.error = err.error?.error || "could not build a look now";
        this._cdr.detectChanges();
      },
    });
  }
}
