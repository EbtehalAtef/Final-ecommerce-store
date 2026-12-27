import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { IProduct } from "../models/product.model";

@Service()
export class ProductAPIService {
  private apiURL = environment.apiURL + "/product";
  private _http = inject(HttpClient);

  getAllProducts(filters: string) {
    return this._http.get<{
      message: string;
      data: IProduct[];
      page: number;
      pages: number;
      total: number;
    }>(this.apiURL + "?" + filters);
  }

  getOutfit(query: string) {
    return this._http.get<{
      message: string;
      data: {
        occasion: string;
        budget: number;
        total: number;
        left: number;
        pieces: {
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
        }[];
        rules: string[];
      };
    }>(this.apiURL + "/outfit?" + query);
  }

  getVariantOptions() {
    return this._http.get<{
      message: string;
      data: { sizes: string[]; colors: string[] };
    }>(this.apiURL + "/options");
  }

  getProductBySlug(slug: string) {
    return this._http.get<{ message: string; data: IProduct }>(
      this.apiURL + "/" + slug,
    );
  }
}
