import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { IItemResponse, IPagedResponse } from "../models/api.model";

@Service()
export class AdminService {
  private apiURL = environment.apiURL;
  private _http = inject(HttpClient);

  getList<T>(path: string) {
    return this._http.get<IPagedResponse<T>>(this.apiURL + path);
  }
  getOne<T>(path: string) {
    return this._http.get<IItemResponse<T>>(this.apiURL + path);
  }
  add<T>(path: string, body: object, headers?: { [key: string]: string }) {
    return this._http.post<IItemResponse<T>>(
      this.apiURL + path,
      body,
      headers ? { headers } : {},
    );
  }
  update<T>(path: string, body: object) {
    return this._http.put<IItemResponse<T>>(this.apiURL + path, body);
  }
  patch<T>(path: string, body: object) {
    return this._http.patch<IItemResponse<T>>(this.apiURL + path, body);
  }
  saveStore(body: object) {
    return this._http.put<IItemResponse<unknown>>(
      this.apiURL + "/setting/store",
      body,
    );
  }
  uploadImage(path: string, file: File) {
    const body = new FormData();
    body.append("img", file);
    return this._http.put<IItemResponse<unknown>>(this.apiURL + path, body);
  }
  remove<T>(path: string) {
    return this._http.delete<IItemResponse<T>>(this.apiURL + path);
  }
}
