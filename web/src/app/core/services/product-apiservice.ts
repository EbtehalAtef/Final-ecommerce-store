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
