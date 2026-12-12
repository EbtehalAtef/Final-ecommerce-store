import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { ICategory } from "../models/category.model";

@Service()
export class CategoryService {
  private apiURL = environment.apiURL + "/category";
  private _http = inject(HttpClient);

  getAllCategories() {
    return this._http.get<{ message: string; data: ICategory[] }>(this.apiURL);
  }
}
