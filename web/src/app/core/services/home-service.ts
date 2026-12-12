import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { IHomeSection } from "../models/home.model";

@Service()
export class HomeService {
  private apiURL = environment.apiURL + "/home";
  private _http = inject(HttpClient);

  getHome() {
    return this._http.get<{ message: string; data: IHomeSection[] }>(
      this.apiURL,
    );
  }
}
