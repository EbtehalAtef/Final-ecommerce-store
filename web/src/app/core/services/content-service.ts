import { environment } from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import { inject, Service } from "@angular/core";
import { BehaviorSubject } from "rxjs";
import {
  IFaq,
  IPage,
  ISocial,
  IStore,
  ITestimonial,
} from "../models/content.model";

@Service()
export class ContentService {
  private apiURL = environment.apiURL;
  private _http = inject(HttpClient);
  private socials: BehaviorSubject<ISocial[]> = new BehaviorSubject<ISocial[]>(
    [],
  );
  private store: BehaviorSubject<IStore> = new BehaviorSubject<IStore>({
    logo: "",
    storeName: "Store",
    contactEmail: "",
    contactPhone: "",
    contactAddress: "",
    heroTitle: "",
    heroText: "",
    heroImage: "",
    heroImageSummer: "",
    heroImageWinter: "",
  });

  getSocialList() {
    return this.socials.asObservable();
  }
  refreshSocials() {
    this.getSocials().subscribe((res) => {
      this.socials.next(res.data);
    });
  }

  getStore() {
    return this._http.get<{ message: string; data: IStore }>(
      this.apiURL + "/setting/store",
    );
  }
  getStoreData() {
    return this.store.asObservable();
  }
  refreshStore() {
    this.getStore().subscribe({
      next: (res) => {
        this.store.next(res.data);
      },
      error: () => {},
    });
  }

  getFaqs() {
    return this._http.get<{ message: string; data: IFaq[] }>(
      this.apiURL + "/faq",
    );
  }
  getPage(slug: string) {
    return this._http.get<{ message: string; data: IPage }>(
      this.apiURL + "/page/" + slug,
    );
  }
  getSocials() {
    return this._http.get<{ message: string; data: ISocial[] }>(
      this.apiURL + "/social",
    );
  }
  getTestimonials(productId?: string, page?: number, limit?: number) {
    const parts: string[] = [];
    if (productId) {
      parts.push("productId=" + productId);
    }
    if (page !== undefined) {
      parts.push("page=" + page);
    }
    if (limit !== undefined) {
      parts.push("limit=" + limit);
    }
    return this._http.get<{
      message: string;
      data: ITestimonial[];
      page?: number;
      pages?: number;
      total?: number;
    }>(
      this.apiURL +
        "/testimonial" +
        (parts.length ? "?" + parts.join("&") : ""),
    );
  }
}
